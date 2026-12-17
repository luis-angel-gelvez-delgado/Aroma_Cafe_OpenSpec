import { Component, computed, inject, model, output, signal } from '@angular/core';
import { pesos } from '../pedidos/formato';
import { TEXTO_DE_ADICIONAL, TEXTO_DE_CATEGORIA, TEXTO_DE_TAMANO } from '../pedidos/textos';
import { Adicional, Categoria, Linea, Producto, Tamano } from '../pedidos/tipos';
import { CatalogoDeCaja } from './catalogo-de-caja';
import { SelectorDeCantidad } from './selector-de-cantidad';

/** Pasos del formulario de pedido. Los cuatro primeros arman una línea. */
export type Paso = 'categoria' | 'producto' | 'tamano' | 'opciones' | 'datos';

export type LineaElegida = Pick<
  Linea,
  'productoId' | 'producto' | 'tamano' | 'adicionales' | 'cantidad'
>;

/** Arma una línea del pedido por pasos, con las opciones que el catálogo admite. */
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
        <h3 class="titulo-del-paso" tabindex="-1">{{ titulo() }}</h3>
        @switch (paso()) {
          @case ('categoria') {
            <div class="cuadricula categorias">
              @for (opcion of categorias; track opcion) {
                <button type="button" class="categoria" (click)="elegirCategoria(opcion)">
                  {{ textoDeCategoria[opcion] }}
                </button>
              }
            </div>
          }
          @case ('producto') {
            <div class="cuadricula">
              @for (opcion of productos(); track opcion.id) {
                <button type="button" class="opcion-grande" (click)="elegirProducto(opcion)">
                  <span>{{ opcion.nombre }}</span>&ngsp;
                  <span class="suave">{{ pesos(opcion.precioBase) }}</span>
                </button>
              }
            </div>
          }
          @case ('tamano') {
            <div class="cuadricula">
              @for (opcion of producto()?.tamanos; track opcion.tamano) {
                <button
                  type="button"
                  class="opcion-grande"
                  [attr.aria-pressed]="tamano() === opcion.tamano"
                  (click)="elegirTamano(opcion.tamano)"
                >
                  <span>{{ textoDeTamano[opcion.tamano] }}</span>&ngsp;
                  <span class="suave">{{ recargo(opcion.recargo) }}</span>
                </button>
              }
            </div>
          }
          @case ('opciones') {
            @if (producto()?.adicionales; as admitidos) {
              @if (admitidos.length) {
                <fieldset>
                  <legend>Adicionales</legend>
                  <div class="fila">
                    @for (opcion of admitidos; track opcion.adicional) {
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
            }
            <div>
              <h4>Cantidad</h4>
              <app-selector-de-cantidad [(cantidad)]="cantidad" />
            </div>
          }
        }
        @if (paso() !== 'categoria') {
          <div class="fila">
            <button type="button" (click)="volver()">Volver</button>
            @if (paso() === 'opciones') {
              <button type="button" class="principal" (click)="agregar()">Agregar al pedido</button>
            }
          </div>
        }
      }
    }
  `,
  styles: `
    h4,
    legend {
      margin: 0 0 0.25rem;
      font-size: 1rem;
      font-weight: 600;
    }

    .cuadricula {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(9rem, 1fr));
      gap: var(--espacio-s);
    }

    .categorias {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }

    .categoria {
      min-height: 7.5rem;
      font-size: 1.25rem;
      font-weight: 600;
    }

    .opcion-grande {
      display: grid;
      align-content: center;
      min-height: 4.5rem;
    }

    .opcion-grande[aria-pressed='true'] {
      border-color: var(--principal);
      box-shadow: inset 0 0 0 1px var(--principal);
    }
  `,
})
export class SeleccionDeProducto {
  readonly paso = model.required<Paso>();
  readonly agregada = output<LineaElegida>();

  protected readonly catalogo = inject(CatalogoDeCaja);

  private readonly categoria = signal<Categoria | null>(null);
  protected readonly producto = signal<Producto | null>(null);
  protected readonly tamano = signal<Tamano | null>(null);
  protected readonly adicionales = signal<readonly Adicional[]>([]);
  protected readonly cantidad = signal(1);

  /** Se está armando una línea. Volver a las categorías la descarta. */
  readonly conProducto = computed(() => this.paso() !== 'categoria' && this.producto() !== null);

  protected readonly productos = computed(() =>
    this.catalogo.productos().filter(({ categoria }) => categoria === this.categoria()),
  );
  protected readonly titulo = computed(() => {
    const categoria = this.categoria();
    const nombre = this.producto()?.nombre;
    const tamano = this.tamano();
    switch (this.paso()) {
      case 'producto':
        return categoria ? TEXTO_DE_CATEGORIA[categoria] : '';
      case 'tamano':
        return `${nombre}: elige el tamaño`;
      case 'opciones':
        return tamano ? `${nombre} ${TEXTO_DE_TAMANO[tamano]}` : nombre;
      default:
        return 'Elige una categoría';
    }
  });

  protected readonly categorias = Object.keys(TEXTO_DE_CATEGORIA) as Categoria[];
  protected readonly textoDeCategoria = TEXTO_DE_CATEGORIA;
  protected readonly textoDeTamano = TEXTO_DE_TAMANO;
  protected readonly textoDeAdicional = TEXTO_DE_ADICIONAL;
  protected readonly pesos = pesos;

  protected elegirCategoria(categoria: Categoria): void {
    this.categoria.set(categoria);
    this.empezarCon(null);
    this.paso.set('producto');
  }

  protected elegirProducto(producto: Producto): void {
    if (producto !== this.producto()) {
      this.empezarCon(producto);
    }
    this.paso.set(producto.tamanos.length ? 'tamano' : 'opciones');
  }

  protected elegirTamano(tamano: Tamano): void {
    this.tamano.set(tamano);
    this.paso.set('opciones');
  }

  protected alternar(adicional: Adicional): void {
    this.adicionales.update((elegidos) =>
      elegidos.includes(adicional)
        ? elegidos.filter((elegido) => elegido !== adicional)
        : [...elegidos, adicional],
    );
  }

  protected volver(): void {
    switch (this.paso()) {
      case 'opciones':
        this.paso.set(this.producto()?.tamanos.length ? 'tamano' : 'producto');
        break;
      case 'tamano':
        this.paso.set('producto');
        break;
      default:
        this.paso.set('categoria');
    }
  }

  protected agregar(): void {
    const producto = this.producto();
    if (!producto) {
      return;
    }
    this.agregada.emit({
      productoId: producto.id,
      producto: producto.nombre,
      tamano: this.tamano(),
      adicionales: [...this.adicionales()],
      cantidad: this.cantidad(),
    });
    this.empezarCon(null);
    this.paso.set('categoria');
  }

  protected recargo(valor: number): string {
    return valor ? `+ ${pesos(valor)}` : 'Sin recargo';
  }

  private empezarCon(producto: Producto | null): void {
    this.producto.set(producto);
    this.tamano.set(null);
    this.adicionales.set([]);
    this.cantidad.set(1);
  }
}
