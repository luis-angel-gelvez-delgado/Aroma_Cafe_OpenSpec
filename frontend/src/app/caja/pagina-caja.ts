import { Component, computed, inject, signal } from '@angular/core';
import { Avisos } from '../pedidos/avisos';
import { PedidosEnPantalla, proveerPedidosEnPantalla } from '../pedidos/pedidos-en-pantalla';
import { Pedido } from '../pedidos/tipos';
import { Encabezado } from '../sesion/encabezado';
import { CatalogoDeCaja } from './catalogo-de-caja';
import { Cobro } from './cobro';
import { FormularioDePedido } from './formulario-de-pedido';
import { TarjetaEnEspera } from './tarjeta-en-espera';
import { TarjetaLista } from './tarjeta-lista';

@Component({
  selector: 'app-pagina-caja',
  imports: [Avisos, Cobro, Encabezado, FormularioDePedido, TarjetaEnEspera, TarjetaLista],
  providers: [proveerPedidosEnPantalla('EN_ESPERA', 'LISTO_PARA_RECOGER'), CatalogoDeCaja],
  template: `
    <main>
      <app-encabezado titulo="Caja" [pedidoAMedias]="nuevo.aMedias()" />
      <app-avisos />
      <div class="columnas">
        <div>
          <!-- Se oculta sin destruirse, para conservar lo escrito -->
          <app-formulario-de-pedido
            #nuevo
            [hidden]="tarea() !== null"
            (registrado)="abrir('cobro', $event)"
          />
          @if (tarea(); as abierta) {
            @if (abierta.tipo === 'cobro') {
              <app-cobro [pedido]="abierta.pedido" (cerrado)="tarea.set(null)" />
            } @else {
              <app-formulario-de-pedido [pedido]="abierta.pedido" (cerrada)="tarea.set(null)" />
            }
          }
        </div>
        <div class="listas">
          <section class="pila">
            <h2>En espera</h2>
            @if (!pantalla.cargado()) {
              <p>Cargando pedidos…</p>
            } @else {
              @for (pedido of enEspera(); track pedido.id) {
                <app-tarjeta-en-espera
                  [pedido]="pedido"
                  [bloqueada]="tarea() !== null"
                  (cobrar)="abrir('cobro', $event)"
                  (editar)="abrir('edicion', $event)"
                />
              } @empty {
                <p>No hay pedidos en espera.</p>
              }
            }
          </section>
          <section class="pila">
            <h2>Listos para entregar</h2>
            @if (!pantalla.cargado()) {
              <p>Cargando pedidos…</p>
            } @else {
              @for (pedido of listos(); track pedido.id) {
                <app-tarjeta-lista [pedido]="pedido" />
              } @empty {
                <p>No hay pedidos listos para entregar.</p>
              }
            }
          </section>
        </div>
      </div>
    </main>
  `,
  styles: `
    main {
      padding: var(--espacio);
    }

    .columnas,
    .listas {
      display: grid;
      align-items: start;
      gap: var(--espacio);
    }

    .columnas {
      grid-template-columns: minmax(0, 1fr);
    }

    .listas {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    @media (min-width: 1200px) {
      .columnas {
        grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
      }
    }
  `,
})
export class PaginaCaja {
  protected readonly pantalla = inject(PedidosEnPantalla);

  /** La edición o el cobro que ocupa el lugar del pedido nuevo, con una copia de su pedido. */
  protected readonly tarea = signal<{ tipo: 'edicion' | 'cobro'; pedido: Pedido } | null>(null);

  protected readonly enEspera = computed(() =>
    this.pantalla.pedidos().filter(({ estado }) => estado === 'EN_ESPERA'),
  );
  protected readonly listos = computed(() =>
    this.pantalla.pedidos().filter(({ estado }) => estado === 'LISTO_PARA_RECOGER'),
  );

  protected abrir(tipo: 'edicion' | 'cobro', pedido: Pedido): void {
    this.tarea.set({ tipo, pedido });
  }
}
