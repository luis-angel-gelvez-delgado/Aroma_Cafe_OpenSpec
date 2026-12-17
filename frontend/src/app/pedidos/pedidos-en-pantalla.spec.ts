import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  TestRequest,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { Component, inject } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ApiDePedidos } from './api-de-pedidos';
import { Avisos } from './avisos';
import {
  PedidosEnPantalla,
  ResultadoDeAccion,
  proveerPedidosEnPantalla,
} from './pedidos-en-pantalla';
import { HOY, crearPedido } from './pruebas';
import { Pedido } from './tipos';

@Component({
  template: '<app-avisos />',
  imports: [Avisos],
  providers: [proveerPedidosEnPantalla('PAGADO', 'EN_PREPARACION')],
})
class PantallaDePrueba {
  readonly pedidos = inject(PedidosEnPantalla);
}

describe('PedidosEnPantalla', () => {
  let http: HttpTestingController;
  let api: ApiDePedidos;
  let fixture: ComponentFixture<PantallaDePrueba>;
  let pantalla: PedidosEnPantalla;

  const LISTA = '/api/pedidos?estado=PAGADO&estado=EN_PREPARACION';
  const pagado = (numero: number, cambios: Partial<Pedido> = {}) =>
    crearPedido(numero, { estado: 'PAGADO', version: 1, ...cambios });

  const consultas = () => http.match(({ urlWithParams }) => urlWithParams === LISTA);
  const unaConsulta = () => {
    const encontradas = consultas();
    expect(encontradas).toHaveLength(1);
    return encontradas[0];
  };
  const avanzar = (ms: number) => vi.advanceTimersByTimeAsync(ms);
  const numeros = () => pantalla.pedidos().map(({ numero }) => numero);
  const elemento = () => fixture.nativeElement as HTMLElement;
  const textoDe = (rol: string) => {
    fixture.detectChanges();
    return elemento().querySelector(`[role="${rol}"]`)?.textContent?.trim();
  };
  const perderConexion = (solicitud: TestRequest) => solicitud.error(new ProgressEvent('error'));
  const rechazar = (solicitud: TestRequest, status: number, codigo: string, detail: string) =>
    solicitud.flush({ status, codigo, detail }, { status, statusText: 'Error' });

  /** Envía "empezar" y guarda su resultado cuando termine. */
  const empezar = (pedido: Pedido) => {
    const envio: { resultado?: ResultadoDeAccion } = {};
    void pantalla
      .enviar(api.empezar(pedido), pedido)
      .then((resultado) => (envio.resultado = resultado));
    return envio;
  };
  const accion = (id: number) => http.expectOne(`/api/pedidos/${id}/empezar`);
  const recarga = (id: number) => http.expectOne(`/api/pedidos/${id}`);

  beforeEach(() => {
    vi.useFakeTimers({ now: new Date(HOY) });
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    api = TestBed.inject(ApiDePedidos);
    fixture = TestBed.createComponent(PantallaDePrueba);
    pantalla = fixture.componentInstance.pedidos;
  });

  afterEach(() => {
    http.verify();
    fixture.destroy();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  describe('actualización automática', () => {
    it('consulta al abrirse y no se da por cargada hasta tener respuesta', () => {
      const consulta = unaConsulta();
      expect(pantalla.cargado()).toBe(false);
      consulta.flush([pagado(2), pagado(1)]);
      expect(pantalla.cargado()).toBe(true);
      expect(numeros()).toEqual([2, 1]);
    });

    it('consulta de nuevo 4 segundos después de cada respuesta y refleja los cambios', async () => {
      unaConsulta().flush([pagado(1)]);
      await avanzar(3_999);
      expect(consultas()).toHaveLength(0);
      await avanzar(1);
      unaConsulta().flush([pagado(1, { estado: 'EN_PREPARACION' }), pagado(2)]);
      expect(pantalla.pedidos().map(({ estado }) => estado)).toEqual(['EN_PREPARACION', 'PAGADO']);
      await avanzar(4_000);
      unaConsulta();
    });

    it('no empieza otra consulta mientras la anterior no termina', async () => {
      const lenta = unaConsulta();
      await avanzar(9_000);
      expect(consultas()).toHaveLength(0);
      lenta.flush([]);
      await avanzar(3_999);
      expect(consultas()).toHaveLength(0);
      await avanzar(1);
      unaConsulta();
    });

    it('consulta de inmediato al volver a estar visible, sin duplicar el ciclo', async () => {
      const visibilidad = vi.spyOn(document, 'visibilityState', 'get');
      unaConsulta().flush([]);
      await avanzar(1_000);

      visibilidad.mockReturnValue('hidden');
      document.dispatchEvent(new Event('visibilitychange'));
      expect(consultas()).toHaveLength(0);

      visibilidad.mockReturnValue('visible');
      document.dispatchEvent(new Event('visibilitychange'));
      const inmediata = unaConsulta();
      document.dispatchEvent(new Event('visibilitychange'));
      expect(consultas()).toHaveLength(0);

      inmediata.flush([]);
      await avanzar(3_999);
      expect(consultas()).toHaveLength(0);
      await avanzar(1);
      unaConsulta();
    });

    it('deja de consultar al salir de la pantalla', async () => {
      unaConsulta().flush([]);
      fixture.destroy();
      document.dispatchEvent(new Event('visibilitychange'));
      await avanzar(60_000);
      expect(consultas()).toHaveLength(0);
    });

    it('cancela la consulta en curso al salir de la pantalla', async () => {
      const consulta = unaConsulta();
      fixture.destroy();
      expect(consulta.cancelled).toBe(true);
      await avanzar(60_000);
      expect(consultas()).toHaveLength(0);
    });
  });

  describe('pérdida de conexión', () => {
    it('conserva los pedidos, avisa y se recupera sola', async () => {
      unaConsulta().flush([pagado(1)]);
      expect(textoDe('status')).toBe('');
      await avanzar(4_000);
      perderConexion(unaConsulta());
      expect(numeros()).toEqual([1]);
      expect(textoDe('status')).toContain('Sin conexión con el sistema');

      await avanzar(4_000);
      unaConsulta().flush([pagado(2)]);
      expect(numeros()).toEqual([2]);
      expect(textoDe('status')).toBe('');
    });

    it('avisa a los 10 segundos sin respuesta y sigue intentándolo', async () => {
      unaConsulta();
      await avanzar(10_000);
      expect(pantalla.conectado()).toBe(false);
      expect(pantalla.cargado()).toBe(false);
      await avanzar(4_000);
      unaConsulta();
    });
  });

  it('si la sesión terminó no avisa de la conexión ni consulta más', async () => {
    unaConsulta().flush([pagado(1)]);
    await avanzar(4_000);
    rechazar(unaConsulta(), 401, 'SESION_REQUERIDA', 'Inicia sesión para continuar');

    expect(pantalla.conectado()).toBe(true);
    expect(textoDe('status')).toBe('');
    document.dispatchEvent(new Event('visibilitychange'));
    await avanzar(60_000);
    expect(consultas()).toHaveLength(0);
  });

  describe('envío de acciones', () => {
    beforeEach(() => unaConsulta().flush([pagado(1), pagado(2)]));

    it('envía una sola solicitud aunque se llame dos veces seguidas', async () => {
      empezar(pagado(1));
      const segunda = empezar(pagado(1));
      expect(pantalla.ocupada()).toBe(true);
      await avanzar(0);
      expect(segunda.resultado).toEqual({ tipo: 'ignorada' });
      accion(101).flush(pagado(1, { estado: 'EN_PREPARACION', version: 2 }));
    });

    it('aplica el resultado y libera la pantalla 1 segundo después', async () => {
      const envio = empezar(pagado(1));
      const empezado = pagado(1, { estado: 'EN_PREPARACION', version: 2 });
      accion(101).flush(empezado);
      await avanzar(0);
      expect(envio.resultado).toEqual({ tipo: 'aplicada', pedido: empezado });
      expect(pantalla.pedidos()).toEqual([empezado, pagado(2)]);

      await avanzar(998);
      expect(pantalla.ocupada()).toBe(true);
      await avanzar(2);
      expect(pantalla.ocupada()).toBe(false);
    });

    it('quita el pedido si su estado nuevo no corresponde a la pantalla', async () => {
      empezar(pagado(1));
      accion(101).flush(pagado(1, { estado: 'LISTO_PARA_RECOGER' }));
      await avanzar(0);
      expect(numeros()).toEqual([2]);
    });

    it('agrega al final un pedido que no estaba', async () => {
      empezar(pagado(3));
      accion(103).flush(pagado(3));
      await avanzar(0);
      expect(numeros()).toEqual([1, 2, 3]);
    });

    it('libera la pantalla de inmediato si la acción falla', async () => {
      empezar(pagado(1));
      rechazar(accion(101), 400, 'DATOS_INVALIDOS', 'Dato no válido');
      await avanzar(0);
      expect(pantalla.ocupada()).toBe(false);
    });

    it('una consulta automática no bloquea la pantalla', async () => {
      await avanzar(4_000);
      unaConsulta();
      expect(pantalla.ocupada()).toBe(false);
    });

    it('descarta una consulta pedida antes de que terminara la acción y la repite', async () => {
      await avanzar(4_000);
      const atrasada = unaConsulta();
      empezar(pagado(1));
      accion(101).flush(pagado(1, { estado: 'LISTO_PARA_RECOGER' }));
      await avanzar(0);

      atrasada.flush([pagado(1), pagado(2)]);
      expect(numeros()).toEqual([2]);
      unaConsulta().flush([pagado(2), pagado(3)]);
      expect(numeros()).toEqual([2, 3]);
    });
  });

  describe('resultado de las acciones', () => {
    beforeEach(() => unaConsulta().flush([pagado(1), pagado(2)]));

    it.each(['ACCION_NO_PERMITIDA', 'PEDIDO_MODIFICADO'])(
      'con 409 %s recarga el pedido, sigue ocupada mientras tanto y no repite la acción',
      async (codigo) => {
        const envio = empezar(pagado(1));
        rechazar(accion(101), 409, codigo, 'Conflicto');
        await avanzar(0);
        expect(pantalla.ocupada()).toBe(true);

        const actual = pagado(1, { estado: 'EN_PREPARACION', version: 2 });
        recarga(101).flush(actual);
        await avanzar(0);
        expect(envio.resultado).toEqual({ tipo: 'conflicto', pedido: actual });
        expect(pantalla.pedidos()).toEqual([actual, pagado(2)]);
        await avanzar(998);
        expect(pantalla.ocupada()).toBe(true);
        await avanzar(2);
        expect(pantalla.ocupada()).toBe(false);
        expect(textoDe('alert')).toContain(
          'El pedido 1 cambió. Su estado actual es "En preparación".',
        );
        http.expectNone('/api/pedidos/101/empezar');
      },
    );

    it('con 409 quita el pedido si ya no corresponde a la pantalla', async () => {
      empezar(pagado(1));
      rechazar(accion(101), 409, 'ACCION_NO_PERMITIDA', 'Conflicto');
      await avanzar(0);
      recarga(101).flush(pagado(1, { estado: 'ENTREGADO' }));
      await avanzar(0);
      expect(numeros()).toEqual([2]);
      expect(pantalla.aviso()).toBe('El pedido 1 cambió. Su estado actual es "Entregado".');
    });

    it('con 409 y sin poder recargar avisa, y lo corrige la siguiente actualización', async () => {
      const envio = empezar(pagado(1));
      rechazar(accion(101), 409, 'PEDIDO_MODIFICADO', 'Conflicto');
      await avanzar(0);
      perderConexion(recarga(101));
      await avanzar(0);
      expect(envio.resultado).toEqual({ tipo: 'conflicto', pedido: null });
      expect(pantalla.aviso()).toBe('El pedido 1 cambió y no se pudo recargar.');
      expect(pantalla.ocupada()).toBe(true);
      await avanzar(1_000);
      expect(pantalla.ocupada()).toBe(false);

      await avanzar(3_000);
      unaConsulta().flush([pagado(2)]);
      expect(numeros()).toEqual([2]);
    });

    it('con 404 muestra el mensaje de la API y consulta la lista', async () => {
      const envio = empezar(pagado(1));
      rechazar(accion(101), 404, 'PEDIDO_NO_ENCONTRADO', 'No existe el pedido 101');
      await avanzar(0);
      expect(envio.resultado).toEqual({ tipo: 'rechazada' });
      expect(pantalla.aviso()).toBe('No existe el pedido 101');
      unaConsulta().flush([pagado(2)]);
      expect(numeros()).toEqual([2]);
    });

    it.each([
      [400, 'DATOS_INVALIDOS'],
      [422, 'PAGO_INSUFICIENTE'],
      [500, 'ERROR_INTERNO'],
    ])('con %i %s muestra el mensaje de la API sin recargar', async (estado, codigo) => {
      const envio = empezar(pagado(1));
      rechazar(accion(101), estado, codigo, 'Mensaje de la API');
      await avanzar(0);
      expect(envio.resultado).toEqual({ tipo: 'rechazada' });
      expect(pantalla.aviso()).toBe('Mensaje de la API');
    });

    const sinConfirmar: [string, (solicitud: TestRequest) => unknown][] = [
      ['se pierde la conexión', perderConexion],
      ['pasan 10 segundos', () => avanzar(10_000)],
      [
        'un intermediario responde 504',
        (solicitud) => solicitud.flush('<html>', { status: 504, statusText: 'Gateway Timeout' }),
      ],
    ];

    it.each(sinConfirmar)('si %s recarga el pedido y avisa', async (_, fallar) => {
      const envio = empezar(pagado(1));
      await fallar(accion(101));
      await avanzar(0);
      consultas().forEach((consulta) => consulta.flush([pagado(1), pagado(2)]));
      expect(pantalla.ocupada()).toBe(true);
      const actual = pagado(1, { estado: 'EN_PREPARACION', version: 2 });
      recarga(101).flush(actual);
      await avanzar(0);
      expect(envio.resultado).toEqual({ tipo: 'sin-confirmar', pedido: actual });
      expect(pantalla.pedidos()[0]).toEqual(actual);
      expect(pantalla.ocupada()).toBe(false);
      expect(pantalla.aviso()).toBe(
        'No se pudo confirmar la acción. El estado actual del pedido 1 es "En preparación".',
      );
      http.expectNone('/api/pedidos/101/empezar');
    });

    it('sin respuesta y sin poder recargar, avisa y permite repetir la acción', async () => {
      empezar(pagado(1));
      perderConexion(accion(101));
      await avanzar(0);
      perderConexion(recarga(101));
      await avanzar(0);
      expect(pantalla.aviso()).toContain('ni recargar el pedido 1');
      empezar(pagado(1));
      accion(101);
    });

    it('en un registro sin respuesta consulta la lista y pide revisarla', async () => {
      const datos = { cliente: 'Marta', modalidad: 'PARA_LLEVAR' as const, lineas: [] };
      void pantalla.enviar(api.registrar(datos), null);
      perderConexion(http.expectOne('/api/pedidos'));
      await avanzar(0);
      expect(pantalla.aviso()).toContain('Revisa los pedidos en espera');
      unaConsulta().flush([pagado(3)]);
      expect(numeros()).toEqual([3]);
    });
  });

  describe('aviso', () => {
    beforeEach(async () => {
      unaConsulta().flush([pagado(1)]);
      empezar(pagado(1));
      rechazar(accion(101), 400, 'DATOS_INVALIDOS', 'Mensaje de la API');
      await avanzar(0);
    });

    it('se anuncia y sigue visible tras una actualización automática', async () => {
      expect(textoDe('alert')).toContain('Mensaje de la API');
      await avanzar(4_000);
      unaConsulta().flush([]);
      expect(textoDe('alert')).toContain('Mensaje de la API');
    });

    it('desaparece cuando el usuario lo cierra', () => {
      fixture.detectChanges();
      elemento().querySelector('button')!.click();
      expect(textoDe('alert')).toBe('');
    });

    it('desaparece al empezar otra acción', () => {
      empezar(pagado(1));
      expect(textoDe('alert')).toBe('');
      accion(101);
    });
  });
});
