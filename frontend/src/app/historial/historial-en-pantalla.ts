import { DestroyRef, Injectable, Provider, inject, signal } from '@angular/core';
import { Subscription } from 'rxjs';
import { ApiDePedidos } from '../pedidos/api-de-pedidos';
import { Pantalla } from '../pedidos/pantalla';
import { FiltrosDelHistorial, PaginaDePedidos } from '../pedidos/tipos';
import { esFaltaDeSesion, problemaDeLaApi } from '../problema-de-la-api';

export type Resultado =
  | { tipo: 'cargando' }
  | { tipo: 'pagina'; pagina: PaginaDePedidos }
  | { tipo: 'fallo'; mensaje: string };

/** Se usa en los `providers` de la página. */
export function proveerHistorialEnPantalla(): Provider[] {
  return [HistorialEnPantalla, { provide: Pantalla, useExisting: HistorialEnPantalla }];
}

/** Última búsqueda del historial y su resultado. Solo consulta cuando se le pide. */
@Injectable()
export class HistorialEnPantalla extends Pantalla {
  private readonly api = inject(ApiDePedidos);

  private readonly _resultado = signal<Resultado>({ tipo: 'cargando' });
  private readonly _aviso = signal<string | null>(null);

  readonly resultado = this._resultado.asReadonly();
  readonly aviso = this._aviso.asReadonly();
  /** El historial no envía acciones ni se actualiza solo. */
  readonly ocupada = signal(false).asReadonly();
  readonly conectado = signal(true).asReadonly();

  private busqueda: { filtros: FiltrosDelHistorial; pagina: number } | null = null;
  private consulta: Subscription | null = null;
  private cerrada = false;

  constructor() {
    super();
    inject(DestroyRef).onDestroy(() => this.detener());
  }

  /** Reemplaza la búsqueda anterior, aunque todavía no tenga respuesta. */
  buscar(filtros: FiltrosDelHistorial, pagina = 1): void {
    if (this.cerrada) {
      return;
    }
    this.consulta?.unsubscribe();
    this.busqueda = { filtros, pagina };
    this._resultado.set({ tipo: 'cargando' });
    this._aviso.set(null);
    this.consulta = this.api.historial(filtros, pagina).subscribe({
      next: (recibida) => {
        // Los pedidos cambiaron de estado y ahora ocupan menos páginas
        if (recibida.totalDePaginas > 0 && pagina > recibida.totalDePaginas) {
          this.buscar(filtros, recibida.totalDePaginas);
          return;
        }
        this._resultado.set({ tipo: 'pagina', pagina: recibida });
      },
      error: (error) => {
        // El interceptor ya lleva a /login
        if (!esFaltaDeSesion(error)) {
          this._resultado.set({
            tipo: 'fallo',
            mensaje:
              problemaDeLaApi(error)?.detalle ??
              'No se pudieron consultar los pedidos porque el sistema no respondió.',
          });
        }
      },
    });
  }

  /** Cambia de página en la última búsqueda, sin tener en cuenta los filtros a medio escribir. */
  irA(pagina: number): void {
    if (this.busqueda) {
      this.buscar(this.busqueda.filtros, pagina);
    }
  }

  reintentar(): void {
    if (this.busqueda) {
      this.buscar(this.busqueda.filtros, this.busqueda.pagina);
    }
  }

  avisar(texto: string): void {
    this._aviso.set(texto);
  }

  cerrarAviso(): void {
    this._aviso.set(null);
  }

  detener(): void {
    this.cerrada = true;
    this.consulta?.unsubscribe();
  }
}
