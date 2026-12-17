import { Component, inject } from '@angular/core';
import { Avisos } from '../pedidos/avisos';
import { PedidosEnPantalla, proveerPedidosEnPantalla } from '../pedidos/pedidos-en-pantalla';
import { Encabezado } from '../sesion/encabezado';
import { TarjetaDeCocina } from './tarjeta-de-cocina';

@Component({
  selector: 'app-pagina-cocina',
  imports: [Avisos, Encabezado, TarjetaDeCocina],
  providers: [proveerPedidosEnPantalla('PAGADO', 'EN_PREPARACION')],
  template: `
    <main>
      <app-encabezado titulo="Cocina" />
      <app-avisos />
      @if (!pantalla.cargado()) {
        <p>Cargando pedidos…</p>
      } @else {
        <ol>
          @for (pedido of pantalla.pedidos(); track pedido.id) {
            <li><app-tarjeta-de-cocina [pedido]="pedido" /></li>
          } @empty {
            <li>No hay pedidos por preparar.</li>
          }
        </ol>
      }
    </main>
  `,
  styles: `
    main {
      padding: var(--espacio);
    }

    ol {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(20rem, 100%), 1fr));
      gap: var(--espacio);
    }

    li {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
    }
  `,
})
export class PaginaCocina {
  protected readonly pantalla = inject(PedidosEnPantalla);
}
