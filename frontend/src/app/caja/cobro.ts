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
import { ApiDePedidos } from '../pedidos/api-de-pedidos';
import { DetalleDelPedido } from '../pedidos/detalle-del-pedido';
import { leerPesos, numeroDelPedido, pesos } from '../pedidos/formato';
import { PedidosEnPantalla } from '../pedidos/pedidos-en-pantalla';
import { Pago, Pedido } from '../pedidos/tipos';

/** Cobra un pedido en efectivo y muestra el cambio hasta que caja lo cierra. */
@Component({
  selector: 'app-cobro',
  imports: [DetalleDelPedido],
  template: `
    <section class="tarjeta pila">
      <h2 #titulo tabindex="-1">{{ pago() ? 'Pago del' : 'Cobrar' }} pedido {{ numero() }}</h2>
      <app-detalle-del-pedido [pedido]="actual()" />
      <p class="monto">
        Total: <strong>{{ pesos(actual().total) }}</strong>
      </p>
      <div role="status">
        @if (pago(); as registrado) {
          <p>Recibido: {{ pesos(registrado.valorRecibido) }}</p>
          <p class="monto cambio">
            Cambio: <strong>{{ pesos(registrado.cambio) }}</strong>
          </p>
        }
      </div>
      @if (pago()) {
        <div class="fila">
          <button
            type="button"
            class="principal"
            [disabled]="pantalla.ocupada()"
            (click)="cerrado.emit()"
          >
            Cerrar cobro
          </button>
        </div>
      } @else {
        <form class="pila" (submit)="confirmar($event)">
          <label class="campo">
            Valor recibido
            <input
              #entrada
              inputmode="numeric"
              autocomplete="off"
              [value]="valor()"
              [attr.aria-invalid]="valorInvalido()"
              (input)="escribir(entrada.value)"
            />
          </label>
          <div role="alert">
            @if (valorInvalido()) {
              <p class="error">
                El valor recibido no es válido. Escribe pesos enteros, como 20000 o 20.000.
              </p>
            }
          </div>
          <div class="fila">
            <button type="submit" class="principal" [disabled]="pantalla.ocupada()">
              Confirmar pago
            </button>
            <button type="button" [disabled]="enviando()" (click)="cerrado.emit()">
              Salir sin cobrar
            </button>
          </div>
        </form>
      }
    </section>
  `,
  styles: `
    .monto {
      font-size: 1.25rem;
    }

    .cambio {
      margin-top: var(--espacio-s);
      padding: var(--espacio);
      border-radius: var(--radio);
      background: var(--exito-fondo);
      color: var(--exito);
      font-size: 1.75rem;
    }

    .error {
      color: var(--peligro);
      font-weight: 600;
    }
  `,
})
export class Cobro {
  /** El pedido como estaba al abrir el cobro. */
  readonly pedido = input.required<Pedido>();
  readonly cerrado = output<void>();

  protected readonly pantalla = inject(PedidosEnPantalla);
  private readonly api = inject(ApiDePedidos);
  private readonly titulo = viewChild.required<ElementRef<HTMLElement>>('titulo');

  /** Lo que se cobra. Cambia solo si hubo que recargar el pedido. */
  protected readonly actual = linkedSignal(() => this.pedido());
  protected readonly pago = signal<Pago | null>(null);
  protected readonly valor = signal('');
  protected readonly valorInvalido = signal(false);
  protected readonly enviando = signal(false);
  /** Se envió un pago sin saber si quedó registrado. */
  private pagoSinConfirmar = false;

  protected readonly numero = computed(() => numeroDelPedido(this.actual()));
  protected readonly pesos = pesos;

  constructor() {
    // En tablet el cobro se abre desde la lista, que está más abajo
    afterNextRender(() => this.titulo().nativeElement.focus());
  }

  protected escribir(valor: string): void {
    this.valor.set(valor);
    this.valorInvalido.set(false);
  }

  protected async confirmar(evento: Event): Promise<void> {
    evento.preventDefault();
    if (this.pantalla.ocupada()) {
      return;
    }
    const valorRecibido = leerPesos(this.valor());
    if (valorRecibido === null) {
      this.valorInvalido.set(true);
      return;
    }
    const pedido = this.actual();
    this.enviando.set(true);
    const resultado = await this.pantalla.enviar(this.api.pagar(pedido, valorRecibido), pedido);
    this.enviando.set(false);
    switch (resultado.tipo) {
      case 'aplicada':
        this.mostrarPago(resultado.pedido);
        break;
      case 'sin-confirmar':
        this.pagoSinConfirmar = true;
        this.continuarCon(resultado.pedido);
        break;
      case 'conflicto':
        this.continuarCon(resultado.pedido);
        break;
    }
  }

  /** Sigue el cobro según el estado actual del pedido, si se pudo recargar. */
  private continuarCon(actual: Pedido | null): void {
    if (!actual) {
      return;
    }
    if (actual.pago && this.pagoSinConfirmar) {
      this.pantalla.cerrarAviso();
      this.mostrarPago(actual);
    } else if (actual.estado !== 'EN_ESPERA') {
      this.cerrado.emit();
    } else if (actual.version !== this.actual().version) {
      this.actual.set(actual);
      this.pantalla.ampliarAviso('Revisa el total y confirma el pago de nuevo.');
    }
  }

  private mostrarPago(pedido: Pedido): void {
    this.actual.set(pedido);
    this.pago.set(pedido.pago);
  }
}
