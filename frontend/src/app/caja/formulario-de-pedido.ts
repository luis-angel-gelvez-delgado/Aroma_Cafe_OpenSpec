import {
  Component,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { FormField, form, validate } from '@angular/forms/signals';
import { ApiDePedidos } from '../pedidos/api-de-pedidos';
import { numeroDelPedido } from '../pedidos/formato';
import { PedidosEnPantalla } from '../pedidos/pedidos-en-pantalla';
import { TEXTO_DE_MODALIDAD, opcionesDeLinea } from '../pedidos/textos';
import { DatosDelPedido, Modalidad, Pedido } from '../pedidos/tipos';
import { LineaElegida, SeleccionDeProducto } from './seleccion-de-producto';
import { SelectorDeCantidad } from './selector-de-cantidad';

const LARGO_MAXIMO_DEL_CLIENTE = 100;

interface DatosDelFormulario {
  cliente: string;
  modalidad: Modalidad | '';
  lineas: LineaElegida[];
}

/** Registra un pedido nuevo o, si recibe uno, lo edita. */
@Component({
  selector: 'app-formulario-de-pedido',
  imports: [FormField, SeleccionDeProducto, SelectorDeCantidad],
  template: `
    <section class="tarjeta pila">
      <h2 #titulo tabindex="-1">{{ encabezado() }}</h2>
      <fieldset class="pila" [disabled]="enviando()">
        <label class="campo">
          Cliente
          <input
            autocomplete="off"
            [formField]="formulario.cliente"
            [attr.aria-invalid]="intentado() && formulario.cliente().invalid()"
          />
        </label>
        <fieldset>
          <legend>Modalidad</legend>
          <div class="fila">
            @for (modalidad of modalidades; track modalidad) {
              <label class="opcion">
                <input type="radio" [value]="modalidad" [formField]="formulario.modalidad" />
                {{ textoDeModalidad[modalidad] }}
              </label>
            }
          </div>
        </fieldset>
        <app-seleccion-de-producto (agregada)="agregar($event)" />
        <div>
          <h3>Productos del pedido</h3>
          <ol>
            @for (linea of modelo().lineas; track $index) {
              <li class="fila linea">
                <span class="descripcion">
                  <strong>{{ $index + 1 }}. {{ linea.producto }}</strong
                  >&ngsp;
                  <span class="suave">{{ opciones(linea) }}</span>
                </span>
                <app-selector-de-cantidad
                  [etiqueta]="'Cantidad de la línea ' + ($index + 1)"
                  [cantidad]="linea.cantidad"
                  (cantidadChange)="cambiarCantidad($index, $event)"
                />
                <button
                  type="button"
                  [attr.aria-label]="'Quitar la línea ' + ($index + 1)"
                  (click)="quitar($index)"
                >
                  Quitar
                </button>
              </li>
            } @empty {
              <li class="suave">Aún no hay productos.</li>
            }
          </ol>
        </div>
      </fieldset>
      <div role="alert">
        @if (intentado() && errores().length) {
          <ul class="errores">
            @for (error of errores(); track error) {
              <li>{{ error }}</li>
            }
          </ul>
        }
      </div>
      <div class="fila">
        <button type="button" class="principal" [disabled]="pantalla.ocupada()" (click)="guardar()">
          {{ pedido() ? 'Guardar cambios' : 'Registrar pedido' }}
        </button>
        @if (pedido()) {
          <button type="button" [disabled]="enviando()" (click)="cerrada.emit()">
            Salir sin guardar
          </button>
        }
      </div>
    </section>
  `,
  styles: `
    legend,
    h3 {
      margin-bottom: 0.25rem;
    }

    .linea {
      padding: var(--espacio-s) 0;
      border-top: 1px solid var(--borde);
    }

    .descripcion {
      flex: 1 1 10rem;
    }

    .errores {
      color: var(--peligro);
      font-weight: 600;
    }
  `,
})
export class FormularioDePedido {
  /** El pedido que se edita, como estaba al abrir la edición. `null` para registrar uno nuevo. */
  readonly pedido = input<Pedido | null>(null);

  readonly registrado = output<Pedido>();
  /** La edición terminó: se guardó, se descartó o ya no es posible. */
  readonly cerrada = output<void>();

  protected readonly pantalla = inject(PedidosEnPantalla);
  private readonly api = inject(ApiDePedidos);
  private readonly titulo = viewChild.required<ElementRef<HTMLElement>>('titulo');
  private readonly seleccion = viewChild.required(SeleccionDeProducto);

  /** Cambia solo si hay que empezar de nuevo con los datos actuales del pedido. */
  private readonly original = linkedSignal(() => this.pedido());
  protected readonly modelo = linkedSignal(() => datosDelFormulario(this.original()));
  protected readonly formulario = form(this.modelo, (ruta) => {
    validate(ruta.cliente, ({ value }) => {
      const largo = [...value().trim()].length;
      if (largo === 0) {
        return { kind: 'falta', message: 'Falta el nombre del cliente.' };
      }
      return largo > LARGO_MAXIMO_DEL_CLIENTE
        ? {
            kind: 'largo',
            message: `El nombre del cliente no puede tener más de ${LARGO_MAXIMO_DEL_CLIENTE} caracteres.`,
          }
        : undefined;
    });
    validate(ruta.modalidad, ({ value }) =>
      value() ? undefined : { kind: 'falta', message: 'Falta elegir la modalidad.' },
    );
    validate(ruta.lineas, ({ value }) =>
      value().length ? undefined : { kind: 'falta', message: 'Agrega al menos un producto.' },
    );
  });

  protected readonly errores = computed(() =>
    [this.formulario.cliente(), this.formulario.modalidad(), this.formulario.lineas()].flatMap(
      (campo) => campo.errors().map(({ message }) => message),
    ),
  );
  protected readonly intentado = signal(false);
  protected readonly enviando = signal(false);
  protected readonly encabezado = computed(() => {
    const original = this.original();
    return original ? `Editar pedido ${numeroDelPedido(original)}` : 'Nuevo pedido';
  });

  protected readonly modalidades = Object.keys(TEXTO_DE_MODALIDAD) as Modalidad[];
  protected readonly textoDeModalidad = TEXTO_DE_MODALIDAD;
  protected readonly opciones = opcionesDeLinea;

  constructor() {
    afterNextRender(() => {
      // En tablet la edición se abre desde la lista, que está más abajo
      if (this.pedido()) {
        this.titulo().nativeElement.focus();
      }
    });
  }

  protected agregar(linea: LineaElegida): void {
    this.cambiarLineas((lineas) => [...lineas, linea]);
  }

  protected cambiarCantidad(indice: number, cantidad: number): void {
    this.cambiarLineas((lineas) =>
      lineas.map((linea, i) => (i === indice ? { ...linea, cantidad } : linea)),
    );
  }

  protected quitar(indice: number): void {
    this.cambiarLineas((lineas) => lineas.filter((_, i) => i !== indice));
  }

  protected async guardar(): Promise<void> {
    if (this.pantalla.ocupada()) {
      return;
    }
    if (this.formulario().invalid()) {
      this.intentado.set(true);
      return;
    }
    const original = this.original();
    const datos = datosDeLaSolicitud(this.modelo());
    this.enviando.set(true);
    const resultado = await this.pantalla.enviar(
      original ? this.api.editar(original, datos) : this.api.registrar(datos),
      original,
    );
    this.enviando.set(false);
    switch (resultado.tipo) {
      case 'aplicada':
        if (original) {
          this.cerrada.emit();
        } else {
          this.vaciar();
          this.registrado.emit(resultado.pedido);
        }
        break;
      case 'conflicto':
        this.continuarCon(resultado.pedido, 'repite la edición.');
        break;
      case 'sin-confirmar':
        this.continuarCon(resultado.pedido, 'comprueba si la edición quedó guardada.');
        break;
    }
  }

  /** Sigue la edición según el estado actual del pedido, si se pudo recargar. */
  private continuarCon(actual: Pedido | null, indicacion: string): void {
    if (!actual) {
      return;
    }
    if (actual.estado !== 'EN_ESPERA') {
      this.cerrada.emit();
    } else if (actual.version !== this.original()?.version) {
      this.original.set(actual);
      this.intentado.set(false);
      this.pantalla.ampliarAviso(`El formulario muestra sus datos actuales: ${indicacion}`);
    }
  }

  private vaciar(): void {
    this.modelo.set(datosDelFormulario(null));
    this.intentado.set(false);
    this.seleccion().limpiar();
  }

  private cambiarLineas(cambio: (lineas: LineaElegida[]) => LineaElegida[]): void {
    this.modelo.update((datos) => ({ ...datos, lineas: cambio(datos.lineas) }));
  }
}

function datosDelFormulario(pedido: Pedido | null): DatosDelFormulario {
  return {
    cliente: pedido?.cliente ?? '',
    modalidad: pedido?.modalidad ?? '',
    lineas: pedido?.lineas ?? [],
  };
}

function datosDeLaSolicitud({ cliente, modalidad, lineas }: DatosDelFormulario): DatosDelPedido {
  return {
    cliente: cliente.trim(),
    modalidad: modalidad as Modalidad,
    lineas: lineas.map(({ productoId, tamano, adicionales, cantidad }) => ({
      productoId,
      tamano,
      adicionales,
      cantidad,
    })),
  };
}
