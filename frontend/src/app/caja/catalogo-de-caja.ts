import { Injectable, inject, signal } from '@angular/core';
import { ApiDePedidos } from '../pedidos/api-de-pedidos';
import { Producto } from '../pedidos/tipos';

/** Catálogo que comparten los formularios de la pantalla de caja. */
@Injectable()
export class CatalogoDeCaja {
  private readonly api = inject(ApiDePedidos);

  private readonly _productos = signal<readonly Producto[]>([]);
  private readonly _estado = signal<'cargando' | 'listo' | 'fallo'>('cargando');

  readonly productos = this._productos.asReadonly();
  readonly estado = this._estado.asReadonly();

  constructor() {
    this.cargar();
  }

  cargar(): void {
    this._estado.set('cargando');
    this.api.catalogo().subscribe({
      next: (productos) => {
        this._productos.set(productos);
        this._estado.set('listo');
      },
      error: () => this._estado.set('fallo'),
    });
  }
}
