import { Component, computed, inject, input, output, signal } from '@angular/core';
import { ApiDePedidos } from '../pedidos/api-de-pedidos';
import { DetalleDelPedido } from '../pedidos/detalle-del-pedido';
import { numeroDelPedido, pesos } from '../pedidos/formato';
import { PedidosEnPantalla } from '../pedidos/pedidos-en-pantalla';
import { Pedido } from '../pedidos/tipos';

/** Pedido sin pagar, que caja puede cobrar, editar o cancelar. */
@Component({
  selector: 'app-tarjeta-en-espera',
  imports: [DetalleDelPedido],
  host: { class: 'tarjeta pila' },
  template: `
    <h3>Pedido {{ numero() }}</h3>
    <app-detalle-del-pedido [pedido]="pedido()" />
    <p>
      Total: <strong>{{ pesos(pedido().total) }}</strong>
    </p>
    @if (confirmando()) {
      <div class="fila" role="group" aria-label="Confirmar la cancelación">
        <p class="pregunta">¿Cancelar este pedido?</p>
        <button type="button" class="peligro" [disabled]="desactivada()" (click)="cancelar()">
          Sí, cancelar
        </button>
        <button type="button" (click)="confirmando.set(false)">No</button>
      </div>
    } @else {
      <div class="fila">
        <button
          type="button"
          class="principal"
          [disabled]="desactivada()"
          (click)="cobrar.emit(pedido())"
        >
          Cobrar
        </button>
        <button type="button" [disabled]="desactivada()" (click)="editar.emit(pedido())">
          Editar
        </button>
        <button
          type="button"
          class="peligro"
          [disabled]="desactivada()"
          (click)="confirmando.set(true)"
        >
          Cancelar
        </button>
      </div>
    }
  `,
  styles: `
    /* En su propia línea, para que un doble toque en "Cancelar" no caiga en "Sí, cancelar" */
    .pregunta {
      flex-basis: 100%;
    }
  `,
})
export class TarjetaEnEspera {
  readonly pedido = input.required<Pedido>();
  /** Hay una edición o un cobro abiertos. */
  readonly bloqueada = input.required<boolean>();

  readonly cobrar = output<Pedido>();
  readonly editar = output<Pedido>();

  private readonly pantalla = inject(PedidosEnPantalla);
  private readonly api = inject(ApiDePedidos);

  protected readonly confirmando = signal(false);
  protected readonly desactivada = computed(() => this.bloqueada() || this.pantalla.ocupada());
  protected readonly numero = computed(() => numeroDelPedido(this.pedido()));
  protected readonly pesos = pesos;

  protected cancelar(): void {
    this.confirmando.set(false);
    void this.pantalla.enviar(this.api.cancelar(this.pedido()), this.pedido());
  }
}
