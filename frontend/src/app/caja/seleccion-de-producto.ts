import { Component, computed, inject, output, signal } from '@angular/core';
import { pesos } from '../pedidos/formato';
import { TEXTO_DE_ADICIONAL, TEXTO_DE_CATEGORIA, TEXTO_DE_TAMANO } from '../pedidos/textos';
import { Adicional, Categoria, Linea, Producto, Tamano } from '../pedidos/tipos';
import { CatalogoDeCaja } from './catalogo-de-caja';
import { SelectorDeCantidad } from './selector-de-cantidad';

export type LineaElegida = Pick<
  Linea,
  'productoId' | 'producto' | 'tamano' | 'adicionales' | 'cantidad'
>;

let instancias = 0;

/** Arma una línea del pedido con las opciones que el catálogo admite para cada producto. */
@Component({
  selector: 'app-seleccion-de-producto',
  imports: [SelectorDeCantidad],
  host: { class: 'pila' },
  template: `
    @switch (catalogo.estado()) {
      @case ('cargando') {
        <p>Cargando el catálogo…</p>
      }
      @case ('fallo') {
        <div class="aviso" role="alert">
          <p>No se pudo cargar el catálogo.</p>
          <button type="button" (click)="catalogo.cargar()">Reintentar</button>
        </div>
      }
      @default {
        @for (grupo of grupos(); track grupo.categoria) {
          <div role="group" [attr.aria-label]="grupo.titulo">
            <h3>{{ grupo.titulo }}</h3>
            <div class="fila">
              @for (opcion of grupo.productos; track opcion.id) {
                <button
                  type="button"
                  class="producto"
                  [attr.aria-pressed]="opcion === producto()"
                  (click)="elegir(opcion)"
                >
                  {{ opcion.nombre }} <span class="suave">{{ pesos(opcion.precioBase) }}</span>
                </button>
              }
            </div>
          </div>
        }
      }
    }
    @if (producto(); as elegido) {
      <div class="tarjeta pila opciones" role="group" [attr.aria-label]="elegido.nombre">
        <h3>{{ elegido.nombre }}</h3>
        @if (elegido.tamanos.length) {
          <fieldset>
            <legend>Tamaño</legend>
            <div class="fila">
              @for (opcion of elegido.tamanos; track opcion.tamano) {
                <label class="opcion">
                  <input
                    type="radio"
                    [name]="grupoDeTamanos"
                    [checked]="tamano() === opcion.tamano"
                    (change)="tamano.set(opcion.tamano)"
                  />
                  {{ textoDeTamano[opcion.tamano] }}
                  <span class="suave">{{ recargo(opcion.recargo) }}</span>
                </label>
              }
            </div>
          </fieldset>
        }
        @if (elegido.adicionales.length) {
          <fieldset>
            <legend>Adicionales</legend>
            <div class="fila">
              @for (opcion of elegido.adicionales; track opcion.adicional) {
                <label class="opcion">
                  <input
                    type="checkbox"
                    [checked]="adicionales().includes(opcion.adicional)"
                    (change)="alternar(opcion.adicional)"
                  />
                  {{ textoDeAdicional[opcion.adicional] }}
                  <span class="suave">{{ recargo(opcion.recargo) }}</span>
                </label>
              }
            </div>
          </fieldset>
        }
        <div class="fila">
          <app-selector-de-cantidad [(cantidad)]="cantidad" />
          <button type="button" [disabled]="faltaTamano()" (click)="agregar(elegido)">
            Agregar al pedido
          </button>
          @if (faltaTamano()) {
            <span class="suave">Elige un tamaño</span>
          }
        </div>
      </div>
    }
  `,
  styles: `
    h3,
    legend {
      margin-bottom: 0.25rem;
    }

    .producto[aria-pressed='true'] {
      border-color: var(--principal);
      box-shadow: inset 0 0 0 1px var(--principal);
    }

    .opciones {
      background: var(--fondo);
    }
  `,
})
export class SeleccionDeProducto {
  readonly agregada = output<LineaElegida>();

  protected readonly catalogo = inject(CatalogoDeCaja);

  protected readonly producto = signal<Producto | null>(null);
  protected readonly tamano = signal<Tamano | null>(null);
  protected readonly adicionales = signal<readonly Adicional[]>([]);
  protected readonly cantidad = signal(1);

  protected readonly faltaTamano = computed(
    () => !!this.producto()?.tamanos.length && !this.tamano(),
  );
  protected readonly grupos = computed(() =>
    (Object.keys(TEXTO_DE_CATEGORIA) as Categoria[]).map((categoria) => ({
      categoria,
      titulo: TEXTO_DE_CATEGORIA[categoria],
      productos: this.catalogo.productos().filter((producto) => producto.categoria === categoria),
    })),
  );

  // Puede haber dos formularios en la página, y cada uno necesita su propio grupo de opciones
  protected readonly grupoDeTamanos = `tamano-${instancias++}`;
  protected readonly textoDeTamano = TEXTO_DE_TAMANO;
  protected readonly textoDeAdicional = TEXTO_DE_ADICIONAL;
  protected readonly pesos = pesos;

  limpiar(): void {
    this.elegir(null);
  }

  protected elegir(producto: Producto | null): void {
    this.producto.set(producto);
    this.tamano.set(null);
    this.adicionales.set([]);
    this.cantidad.set(1);
  }

  protected alternar(adicional: Adicional): void {
    this.adicionales.update((elegidos) =>
      elegidos.includes(adicional)
        ? elegidos.filter((elegido) => elegido !== adicional)
        : [...elegidos, adicional],
    );
  }

  protected agregar({ id, nombre }: Producto): void {
    this.agregada.emit({
      productoId: id,
      producto: nombre,
      tamano: this.tamano(),
      adicionales: [...this.adicionales()],
      cantidad: this.cantidad(),
    });
    this.limpiar();
  }

  protected recargo(valor: number): string {
    return valor ? `+ ${pesos(valor)}` : 'Sin recargo';
  }
}
