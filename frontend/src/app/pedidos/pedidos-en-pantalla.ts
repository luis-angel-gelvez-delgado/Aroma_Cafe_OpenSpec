import { DOCUMENT } from '@angular/common';
import { DestroyRef, Injectable, InjectionToken, Provider, inject, signal } from '@angular/core';
import { Observable, Subscription, firstValueFrom } from 'rxjs';
import { esFaltaDeSesion, problemaDeLaApi } from '../problema-de-la-api';
import { ApiDePedidos } from './api-de-pedidos';
import { numeroDelPedido } from './formato';
import { Pantalla } from './pantalla';
import { TEXTO_DE_ESTADO } from './textos';
import { EstadoPedido, Pedido } from './tipos';

const ESPERA_ENTRE_CONSULTAS = 4_000;
/** Evita que un doble toque ejecute la acción que aparece en el mismo lugar. */
const PAUSA_TRAS_ACCION = 1_000;

const ESTADOS_DE_LA_PANTALLA = new InjectionToken<readonly EstadoPedido[]>(
  'Estados de los pedidos que muestra la pantalla',
);

/** Se usa en los `providers` de cada página, para que las consultas terminen al salir de ella. */
export function proveerPedidosEnPantalla(...estados: EstadoPedido[]): Provider[] {
  return [
    PedidosEnPantalla,
    { provide: Pantalla, useExisting: PedidosEnPantalla },
    { provide: ESTADOS_DE_LA_PANTALLA, useValue: estados },
  ];
}

export type ResultadoDeAccion =
  | { tipo: 'aplicada'; pedido: Pedido }
  /** La API respondió 409. `pedido` es el recargado, o `null` si no se pudo recargar. */
  | { tipo: 'conflicto'; pedido: Pedido | null }
  /** No se sabe si la acción se aplicó. `pedido` es el recargado, si se pudo. */
  | { tipo: 'sin-confirmar'; pedido: Pedido | null }
  | { tipo: 'rechazada' }
  /** Había otra acción en curso, o se salió de la pantalla: no hay nada que hacer. */
  | { tipo: 'ignorada' };

/** Pedidos de una pantalla de trabajo: los mantiene al día y envía las acciones de una en una. */
@Injectable()
export class PedidosEnPantalla extends Pantalla {
  private readonly api = inject(ApiDePedidos);
  private readonly estados = inject(ESTADOS_DE_LA_PANTALLA);
  private readonly documento = inject(DOCUMENT);

  private readonly _pedidos = signal<readonly Pedido[]>([]);
  private readonly _cargado = signal(false);
  private readonly _conectado = signal(true);
  private readonly _ocupada = signal(false);
  private readonly _aviso = signal<string | null>(null);

  readonly pedidos = this._pedidos.asReadonly();
  /** `false` hasta la primera consulta que termina bien. */
  readonly cargado = this._cargado.asReadonly();
  readonly conectado = this._conectado.asReadonly();
  /**
   * Hay una acción en curso, o acaba de aplicarse o de terminar en conflicto. Desactiva los botones
   * que envían una.
   */
  readonly ocupada = this._ocupada.asReadonly();
  readonly aviso = this._aviso.asReadonly();

  private consulta: Subscription | null = null;
  private proximaConsulta: ReturnType<typeof setTimeout> | undefined;
  /** Aumenta con cada cambio que deja atrasadas las consultas ya enviadas. */
  private cambios = 0;
  /** Se salió de la pantalla o terminó la sesión: no se consulta más. */
  private cerrada = false;

  constructor() {
    super();
    const alCambiarVisibilidad = () => {
      if (this.documento.visibilityState === 'visible') {
        this.consultar();
      }
    };
    this.documento.addEventListener('visibilitychange', alCambiarVisibilidad);
    inject(DestroyRef).onDestroy(() => {
      this.documento.removeEventListener('visibilitychange', alCambiarVisibilidad);
      this.detener();
    });
    this.consultar();
  }

  detener(): void {
    this.cerrada = true;
    clearTimeout(this.proximaConsulta);
    this.consulta?.unsubscribe();
  }

  /**
   * Envía una petición que registra o cambia un pedido y trata su resultado. No hace nada si hay
   * otra en curso.
   *
   * @param pedido el que cambia la petición; `null` si lo registra
   */
  async enviar(peticion: Observable<Pedido>, pedido: Pedido | null): Promise<ResultadoDeAccion> {
    if (this._ocupada()) {
      return { tipo: 'ignorada' };
    }
    this._ocupada.set(true);
    this._aviso.set(null);
    const resultado = await this.resolver(peticion, pedido);
    if (resultado.tipo === 'aplicada' || resultado.tipo === 'conflicto') {
      setTimeout(() => this._ocupada.set(false), PAUSA_TRAS_ACCION);
    } else {
      this._ocupada.set(false);
    }
    return this.cerrada ? { tipo: 'ignorada' } : resultado;
  }

  avisar(texto: string): void {
    this._aviso.set(texto);
  }

  cerrarAviso(): void {
    this._aviso.set(null);
  }

  /** Completa el aviso de un conflicto con lo que debe hacer el usuario. */
  ampliarAviso(texto: string): void {
    this._aviso.update((aviso) => (aviso ? `${aviso} ${texto}` : texto));
  }

  private async resolver(
    peticion: Observable<Pedido>,
    pedido: Pedido | null,
  ): Promise<ResultadoDeAccion> {
    let actualizado: Pedido;
    try {
      actualizado = await firstValueFrom(peticion);
    } catch (error) {
      return this.resolverFallo(error, pedido);
    }
    this.aplicar(actualizado);
    return { tipo: 'aplicada', pedido: actualizado };
  }

  private async resolverFallo(error: unknown, pedido: Pedido | null): Promise<ResultadoDeAccion> {
    const problema = problemaDeLaApi(error);
    if (problema?.estado === 409 && pedido) {
      const recargado = await this.recargar(pedido);
      this._aviso.set(
        recargado
          ? `El pedido ${numeroDelPedido(recargado)} cambió. Su estado actual es "${TEXTO_DE_ESTADO[recargado.estado]}".`
          : `El pedido ${numeroDelPedido(pedido)} cambió y no se pudo recargar.`,
      );
      return { tipo: 'conflicto', pedido: recargado };
    }
    if (problema) {
      this._aviso.set(problema.detalle);
      if (problema.estado === 404) {
        this.refrescar();
      }
      return { tipo: 'rechazada' };
    }
    if (!pedido) {
      this._aviso.set(
        'El sistema no respondió y el pedido pudo quedar registrado. Revisa los pedidos en espera antes de intentarlo de nuevo.',
      );
      this.refrescar();
      return { tipo: 'sin-confirmar', pedido: null };
    }
    const recargado = await this.recargar(pedido);
    this._aviso.set(
      recargado
        ? `No se pudo confirmar la acción. El estado actual del pedido ${numeroDelPedido(recargado)} es "${TEXTO_DE_ESTADO[recargado.estado]}".`
        : `No se pudo confirmar la acción ni recargar el pedido ${numeroDelPedido(pedido)}. Revisa su estado antes de repetirla.`,
    );
    return { tipo: 'sin-confirmar', pedido: recargado };
  }

  private async recargar({ id }: Pedido): Promise<Pedido | null> {
    try {
      const recargado = await firstValueFrom(this.api.consultar(id));
      this.aplicar(recargado);
      return recargado;
    } catch {
      return null;
    }
  }

  private aplicar(pedido: Pedido): void {
    this.cambios++;
    this._pedidos.update((pedidos) => {
      if (!this.estados.includes(pedido.estado)) {
        return pedidos.filter(({ id }) => id !== pedido.id);
      }
      return pedidos.some(({ id }) => id === pedido.id)
        ? pedidos.map((anterior) => (anterior.id === pedido.id ? pedido : anterior))
        : [...pedidos, pedido];
    });
  }

  /** Consulta la lista ya. Si hay una consulta en curso, la descarta y la repite al terminar. */
  private refrescar(): void {
    this.cambios++;
    this.consultar();
  }

  private consultar(): void {
    if (this.consulta || this.cerrada) {
      return;
    }
    clearTimeout(this.proximaConsulta);
    const cambiosAlPedir = this.cambios;
    this.consulta = this.api.listar(this.estados).subscribe({
      next: (pedidos) => {
        this.consulta = null;
        this._conectado.set(true);
        if (cambiosAlPedir !== this.cambios) {
          this.consultar();
          return;
        }
        this._pedidos.set(pedidos);
        this._cargado.set(true);
        this.programarConsulta();
      },
      error: (error) => {
        this.consulta = null;
        if (esFaltaDeSesion(error)) {
          this.cerrada = true;
          return;
        }
        this._conectado.set(false);
        this.programarConsulta();
      },
    });
  }

  private programarConsulta(): void {
    this.proximaConsulta = setTimeout(() => this.consultar(), ESPERA_ENTRE_CONSULTAS);
  }
}
