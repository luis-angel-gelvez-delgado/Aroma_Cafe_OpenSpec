import {
  HttpTestingController,
  TestRequest,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { vi } from 'vitest';
import { appConfig } from '../app.config';
import { Estacion } from '../sesion/sesion';
import { HOY } from './pruebas';
import { EstadoPedido, Pedido } from './tipos';

// La aplicación no importa este archivo.

/** Abre una pantalla por su ruta, con un reloj simulado, y la maneja como lo haría el usuario. */
export class PantallaDePrueba {
  readonly http = TestBed.inject(HttpTestingController);
  private adelanto = 0;

  private constructor(private readonly harness: RouterTestingHarness) {
    const ahora = performance.now.bind(performance);
    vi.spyOn(performance, 'now').mockImplementation(() => ahora() + this.adelanto);
  }

  /** Con la sesión de la estación a la que pertenece la ruta, salvo que se indique otra. */
  static async abrir(
    ruta: string,
    sesion: Estacion | null = ruta === '/cocina' ? 'COCINA' : 'CAJA',
  ): Promise<PantallaDePrueba> {
    vi.useFakeTimers({ now: new Date(HOY) });
    TestBed.configureTestingModule({
      providers: [...appConfig.providers, provideHttpClientTesting()],
    });
    const pantalla = new PantallaDePrueba(await RouterTestingHarness.create());
    await pantalla.navegar(ruta, (solicitud) => solicitud.flush({ estacion: sesion }));
    return pantalla;
  }

  /** Navega y responde con `responder` cada consulta de la sesión que hagan las guardas. */
  async navegar(ruta: string, responder: (solicitud: TestRequest) => unknown): Promise<void> {
    const navegacion = { terminada: false };
    void TestBed.inject(Router)
      .navigateByUrl(ruta)
      .finally(() => (navegacion.terminada = true));
    while (!navegacion.terminada) {
      this.http.match({ method: 'GET', url: '/api/sesion' }).forEach(responder);
      await this.avanzar();
    }
    await this.avanzar();
  }

  get ruta(): string {
    return TestBed.inject(Router).url;
  }

  /** Va en el `afterEach`: comprueba que no queden solicitudes sin revisar. */
  cerrar(): void {
    this.http.verify();
    this.harness.fixture.destroy();
    vi.restoreAllMocks();
    vi.useRealTimers();
  }

  get raiz(): HTMLElement {
    return this.harness.routeNativeElement!;
  }

  async avanzar(ms = 0): Promise<void> {
    await vi.advanceTimersByTimeAsync(ms);
    this.harness.detectChanges();
  }

  /** Responde la consulta automática en curso. */
  async responderLista(pedidos: Pedido[]): Promise<void> {
    this.solicitudDeLista().flush(pedidos);
    await this.avanzar();
  }

  /** Espera la siguiente consulta automática y la responde. */
  async actualizar(pedidos: Pedido[]): Promise<void> {
    await this.avanzar(4_000);
    await this.responderLista(pedidos);
  }

  solicitudDeLista(): TestRequest {
    return this.http.expectOne(({ url, method }) => url === '/api/pedidos' && method === 'GET');
  }

  estadosConsultados(solicitud: TestRequest): EstadoPedido[] {
    return solicitud.request.params.getAll('estado') as EstadoPedido[];
  }

  solicitud(method: string, url: string): TestRequest {
    return this.http.expectOne({ method, url });
  }

  async responder(solicitud: TestRequest, cuerpo: object): Promise<void> {
    solicitud.flush(cuerpo);
    await this.avanzar();
  }

  async rechazar(
    solicitud: TestRequest,
    status: number,
    codigo: string,
    detail: string,
  ): Promise<void> {
    solicitud.flush({ status, codigo, detail }, { status, statusText: 'Error' });
    await this.avanzar();
  }

  async perderConexion(solicitud: TestRequest): Promise<void> {
    solicitud.error(new ProgressEvent('error'));
    await this.avanzar();
  }

  /** Botones visibles con ese texto. */
  botones(nombre: string, en: Element = this.raiz): HTMLButtonElement[] {
    return [...en.querySelectorAll('button')].filter(
      (boton) => textoDe(boton) === nombre && !boton.closest('[hidden]'),
    );
  }

  boton(nombre: string, en: Element = this.raiz): HTMLButtonElement {
    const encontrados = this.botones(nombre, en);
    if (encontrados.length !== 1) {
      throw new Error(`Hay ${encontrados.length} botones "${nombre}"`);
    }
    return encontrados[0];
  }

  async pulsar(nombre: string, en: Element = this.raiz): Promise<void> {
    this.boton(nombre, en).click();
    await this.avanzar();
  }

  /**
   * Pulsa el botón que empieza por ese texto y deja pasar la pausa entre pasos, sin adelantar los
   * temporizadores de las consultas automáticas.
   */
  async avanzarPaso(nombre: string, en: Element = this.raiz): Promise<void> {
    const boton = [...en.querySelectorAll('button')].find(
      (opcion) => textoDe(opcion).startsWith(nombre) && !opcion.closest('[hidden]'),
    );
    if (!boton) {
      throw new Error(`No hay un botón "${nombre}"`);
    }
    boton.click();
    await this.avanzar();
    this.adelanto += 400;
  }

  /** Control visible cuya etiqueta empieza por ese texto. */
  control(etiqueta: string, en: Element = this.raiz): HTMLInputElement {
    const encontrados = [...en.querySelectorAll('label')].filter(
      (label) => textoDe(label).startsWith(etiqueta) && !label.closest('[hidden]'),
    );
    if (encontrados.length !== 1) {
      throw new Error(`Hay ${encontrados.length} controles "${etiqueta}"`);
    }
    return encontrados[0].querySelector('input')!;
  }

  async marcar(etiqueta: string, en: Element = this.raiz): Promise<void> {
    this.control(etiqueta, en).click();
    await this.avanzar();
  }

  async escribir(etiqueta: string, texto: string, en: Element = this.raiz): Promise<void> {
    const control = this.control(etiqueta, en);
    control.value = texto;
    control.dispatchEvent(new Event('input', { bubbles: true }));
    control.dispatchEvent(new Event('change', { bubbles: true }));
    await this.avanzar();
  }

  /** Sección visible con ese título. */
  seccion(titulo: string): HTMLElement {
    const encontrado = [...this.raiz.querySelectorAll('h1, h2, h3')].find(
      (elemento) => textoDe(elemento) === titulo && !elemento.closest('[hidden]'),
    );
    const seccion = encontrado?.closest<HTMLElement>('section, .tarjeta');
    if (!seccion) {
      throw new Error(`No hay una sección "${titulo}"`);
    }
    return seccion;
  }

  texto(en: Element = this.raiz): string {
    return textoDe(en);
  }

  /** Texto de cada elemento que cumple el selector. */
  textos(selector: string, en: Element = this.raiz): string[] {
    return [...en.querySelectorAll(selector)].map(textoDe);
  }

  aviso(): string {
    return this.textos('app-avisos [role="alert"] p').join();
  }
}

function textoDe(elemento: Element): string {
  return elemento.textContent!.replace(/\s+/g, ' ').trim();
}
