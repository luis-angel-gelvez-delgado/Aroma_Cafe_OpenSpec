import { Component, computed, inject, input } from '@angular/core';
import { ApiDePedidos } from '../pedidos/api-de-pedidos';
import { DetalleDelPedido } from '../pedidos/detalle-del-pedido';
import { numeroDelPedido } from '../pedidos/formato';
import { PedidosEnPantalla } from '../pedidos/pedidos-en-pantalla';
import { Pedido } from '../pedidos/tipos';

/** Pedido que cocina terminó y el cliente aún no recoge. */
@Component({
  selector: 'app-tarjeta-lista',
  imports: [DetalleDelPedido],
  host: { class: 'tarjeta pila' },
  template: `
    <h3>Pedido {{ numero() }}</h3>
    <app-detalle-del-pedido [pedido]="pedido()" />
    <button type="button" class="principal" [disabled]="pantalla.ocupada()" (click)="entregar()">
      Entregar
    </button>
  `,
})
export class TarjetaLista {
  readonly pedido = input.required<Pedido>();

  protected readonly pantalla = inject(PedidosEnPantalla);
  private readonly api = inject(ApiDePedidos);

  protected readonly numero = computed(() => numeroDelPedido(this.pedido()));

  protected entregar(): void {
    void this.pantalla.enviar(this.api.entregar(this.pedido()), this.pedido());
  }
}
