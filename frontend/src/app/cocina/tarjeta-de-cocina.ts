import { Component, computed, inject, input } from '@angular/core';
import { ApiDePedidos } from '../pedidos/api-de-pedidos';
import { DetalleDelPedido } from '../pedidos/detalle-del-pedido';
import { numeroDelPedido } from '../pedidos/formato';
import { PedidosEnPantalla } from '../pedidos/pedidos-en-pantalla';
import { TEXTO_DE_ESTADO } from '../pedidos/textos';
import { Pedido } from '../pedidos/tipos';

@Component({
  selector: 'app-tarjeta-de-cocina',
  imports: [DetalleDelPedido],
  host: { class: 'tarjeta', '[class.en-preparacion]': 'enPreparacion()' },
  template: `
    <div class="fila encabezado">
      <h2>Pedido {{ numero() }}</h2>
      <span class="estado">{{ estado() }}</span>
    </div>
    <app-detalle-del-pedido [pedido]="pedido()" />
    <button type="button" class="principal" [disabled]="pantalla.ocupada()" (click)="avanzar()">
      {{ enPreparacion() ? 'Listo' : 'Empezar' }}
    </button>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: var(--espacio);
      border-width: 2px;
      font-size: 1.125rem;
    }

    :host(.en-preparacion) {
      border-color: var(--exito);
    }

    .encabezado {
      justify-content: space-between;
    }

    h2 {
      font-size: 1.5rem;
    }

    .estado {
      padding: 0.25rem 0.75rem;
      border-radius: 1rem;
      background: var(--alerta-fondo);
      color: var(--alerta);
      font-weight: 600;
    }

    :host(.en-preparacion) .estado {
      background: var(--exito-fondo);
      color: var(--exito);
    }

    /* El botón queda abajo aunque la tarjeta vecina sea más alta */
    button {
      width: 100%;
      min-height: 4rem;
      margin-top: auto;
      font-size: 1.375rem;
    }

    :host(.en-preparacion) button {
      border-color: var(--exito);
      background: var(--exito);
    }
  `,
})
export class TarjetaDeCocina {
  readonly pedido = input.required<Pedido>();

  protected readonly pantalla = inject(PedidosEnPantalla);
  private readonly api = inject(ApiDePedidos);

  protected readonly numero = computed(() => numeroDelPedido(this.pedido()));
  protected readonly estado = computed(() => TEXTO_DE_ESTADO[this.pedido().estado]);
  protected readonly enPreparacion = computed(() => this.pedido().estado === 'EN_PREPARACION');

  protected avanzar(): void {
    const pedido = this.pedido();
    const accion = this.enPreparacion() ? this.api.marcarListo(pedido) : this.api.empezar(pedido);
    void this.pantalla.enviar(accion, pedido);
  }
}
