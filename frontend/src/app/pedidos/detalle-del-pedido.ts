import { Component, input } from '@angular/core';
import { pesos } from './formato';
import { TEXTO_DE_MODALIDAD, opcionesDeLinea } from './textos';
import { Pedido } from './tipos';

/** Cliente, modalidad y líneas de un pedido, con sus precios si se piden. */
@Component({
  selector: 'app-detalle-del-pedido',
  template: `
    <p class="cliente">{{ pedido().cliente }}</p>
    <p class="suave">{{ modalidad[pedido().modalidad] }}</p>
    <ul>
      @for (linea of pedido().lineas; track $index) {
        <li>
          <strong>{{ linea.cantidad }} × {{ linea.producto }}</strong
          >&ngsp;
          @if (opciones(linea); as texto) {
            <span>{{ texto }}</span>
          }
          @if (conPrecios()) {
            <span class="precios">
              <span>Precio: {{ pesos(linea.precioUnitario) }}</span>
              <span>Subtotal: {{ pesos(linea.subtotal) }}</span>
            </span>
          }
        </li>
      }
    </ul>
  `,
  styles: `
    :host {
      display: block;
    }

    .cliente {
      font-weight: 600;
    }

    ul {
      margin-top: var(--espacio-s);
    }

    li {
      padding: 0.25rem 0;
      border-top: 1px solid var(--borde);
    }

    span {
      display: block;
    }

    .precios {
      display: flex;
      justify-content: space-between;
      gap: var(--espacio);
    }
  `,
})
export class DetalleDelPedido {
  readonly pedido = input.required<Pedido>();
  readonly conPrecios = input(false);

  protected readonly modalidad = TEXTO_DE_MODALIDAD;
  protected readonly opciones = opcionesDeLinea;
  protected readonly pesos = pesos;
}
