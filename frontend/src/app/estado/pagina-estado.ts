import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { EstadoDelSistema } from './estado-del-sistema';

@Component({
  selector: 'app-pagina-estado',
  template: `
    <main>
      <h1>Café Aroma</h1>
      <p role="status">
        @switch (disponible()) {
          @case (undefined) {
            Comprobando el sistema…
          }
          @case (true) {
            Sistema disponible
          }
          @default {
            Sistema no disponible
          }
        }
      </p>
    </main>
  `,
  styles: `
    main {
      padding: 2rem;
      font-family: system-ui, sans-serif;
    }
  `,
})
export class PaginaEstado {
  /** `undefined` mientras la consulta está en curso. */
  protected readonly disponible = toSignal(inject(EstadoDelSistema).consultarDisponibilidad());
}
