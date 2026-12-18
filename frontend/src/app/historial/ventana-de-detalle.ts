import { Component, ElementRef, afterNextRender, input, output, viewChild } from '@angular/core';
import { DetalleDelPedido } from '../pedidos/detalle-del-pedido';
import { fechaYHora, pesos } from '../pedidos/formato';
import { TEXTO_DE_ESTADO } from '../pedidos/textos';
import { Pedido } from '../pedidos/tipos';

/** Datos completos de un pedido, sobre el resto de la pantalla. Se abre al crearse. */
@Component({
  selector: 'app-ventana-de-detalle',
  imports: [DetalleDelPedido],
  template: `
    <dialog #ventana aria-labelledby="titulo-del-detalle" (close)="cerrada.emit()">
      <header>
        <h2 id="titulo-del-detalle">Pedido {{ pedido().numero }}</h2>
        <button type="button" autofocus (click)="ventana.close()">Cerrar</button>
      </header>
      <div class="contenido pila">
        <div>
          <p>
            Estado: <strong>{{ estados[pedido().estado] }}</strong>
          </p>
          <p class="suave">{{ fechaYHora(pedido().registradoEn) }}</p>
        </div>
        <app-detalle-del-pedido [pedido]="pedido()" [conPrecios]="true" />
        <dl>
          <div class="total">
            <dt>Total</dt>
            <dd>{{ pesos(pedido().total) }}</dd>
          </div>
          @if (pedido().pago; as pago) {
            <div>
              <dt>Valor recibido</dt>
              <dd>{{ pesos(pago.valorRecibido) }}</dd>
            </div>
            <div>
              <dt>Cambio</dt>
              <dd>{{ pesos(pago.cambio) }}</dd>
            </div>
          }
        </dl>
        @if (!pedido().pago) {
          <p>Sin pago registrado</p>
        }
      </div>
    </dialog>
  `,
  styles: `
    dialog {
      width: min(30rem, calc(100vw - 2 * var(--espacio)));
      max-height: calc(100dvh - 2 * var(--espacio));
      padding: 0;
      border: 1px solid var(--borde);
      border-radius: var(--radio);
      background: var(--superficie);
      color: inherit;
    }

    /* Solo abierta: si no, se vería también cerrada */
    dialog[open] {
      display: flex;
      flex-direction: column;
    }

    dialog::backdrop {
      background: rgb(0 0 0 / 50%);
    }

    header {
      display: flex;
      flex: none;
      align-items: center;
      justify-content: space-between;
      gap: var(--espacio);
      padding: var(--espacio);
      border-bottom: 1px solid var(--borde);
    }

    .contenido {
      min-height: 0;
      padding: var(--espacio);
      overflow-y: auto;
    }

    dl div {
      display: flex;
      justify-content: space-between;
      gap: var(--espacio);
    }

    .total {
      font-size: 1.25rem;
      font-weight: 600;
    }
  `,
})
export class VentanaDeDetalle {
  readonly pedido = input.required<Pedido>();
  readonly cerrada = output<void>();

  private readonly ventana = viewChild.required<ElementRef<HTMLDialogElement>>('ventana');

  protected readonly estados = TEXTO_DE_ESTADO;
  protected readonly fechaYHora = fechaYHora;
  protected readonly pesos = pesos;

  constructor() {
    afterNextRender(() => this.ventana().nativeElement.showModal());
  }
}
