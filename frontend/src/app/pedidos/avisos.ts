import { Component, inject } from '@angular/core';
import { PedidosEnPantalla } from './pedidos-en-pantalla';

/** Avisos de la pantalla. Quedan a la vista aunque se desplace la página. */
@Component({
  selector: 'app-avisos',
  template: `
    <div role="status">
      @if (!pantalla.conectado()) {
        <p class="aviso alerta">
          Sin conexión con el sistema. Los pedidos pueden estar desactualizados. Reintentando…
        </p>
      }
    </div>
    <div role="alert">
      @if (pantalla.aviso(); as aviso) {
        <div class="aviso">
          <p>{{ aviso }}</p>
          <button type="button" (click)="pantalla.cerrarAviso()">Cerrar aviso</button>
        </div>
      }
    </div>
  `,
  styles: `
    :host {
      position: sticky;
      z-index: 1;
      top: 0;
      display: block;
    }

    .aviso {
      margin-bottom: var(--espacio-s);
      box-shadow: 0 2px 8px rgb(0 0 0 / 20%);
    }

    button {
      flex: none;
    }
  `,
})
export class Avisos {
  protected readonly pantalla = inject(PedidosEnPantalla);
}
