import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { Avisos } from '../pedidos/avisos';
import { fechaYHora, hoyEnColombia, pesos } from '../pedidos/formato';
import { TEXTO_DE_ESTADO } from '../pedidos/textos';
import { EstadoPedido, Pedido } from '../pedidos/tipos';
import { Encabezado } from '../sesion/encabezado';
import { HistorialEnPantalla, proveerHistorialEnPantalla } from './historial-en-pantalla';
import { VentanaDeDetalle } from './ventana-de-detalle';

@Component({
  selector: 'app-pagina-historial',
  imports: [Avisos, Encabezado, VentanaDeDetalle],
  providers: [proveerHistorialEnPantalla()],
  template: `
    <main>
      <app-encabezado titulo="Historial de pedidos" [enHistorial]="true" />
      <app-avisos />
      <div class="pila">
        <form class="tarjeta pila" novalidate (submit)="buscar($event)">
          <div class="filtros">
            <label class="campo">
              Desde
              <input
                #campoDesde
                type="date"
                max="9999-12-31"
                [value]="desde()"
                [attr.aria-invalid]="errorDesde() !== null"
                aria-describedby="error-de-fechas"
                (input)="desde.set(campoDesde.value)"
              />
            </label>
            <label class="campo">
              Hasta
              <input
                #campoHasta
                type="date"
                max="9999-12-31"
                [value]="hasta()"
                [attr.aria-invalid]="errorHasta() !== null"
                aria-describedby="error-de-fechas"
                (input)="hasta.set(campoHasta.value)"
              />
            </label>
            <label class="campo">
              Estado
              <select #campoEstado (change)="elegirEstado(campoEstado.value)">
                <option value="" [selected]="estado() === null">Todos</option>
                @for (opcion of estados; track opcion) {
                  <option [value]="opcion" [selected]="estado() === opcion">
                    {{ textoDeEstado[opcion] }}
                  </option>
                }
              </select>
            </label>
            <label class="campo">
              Cliente
              <input
                #campoCliente
                autocomplete="off"
                maxlength="100"
                [value]="cliente()"
                (input)="cliente.set(campoCliente.value)"
              />
            </label>
          </div>
          <div id="error-de-fechas" role="alert">
            @if (errorDesde(); as error) {
              <p class="error">{{ error }}</p>
            }
            @if (errorHasta(); as error) {
              <p class="error">{{ error }}</p>
            }
          </div>
          <div class="fila">
            <button type="submit" class="principal">Buscar</button>
            <button type="button" (click)="verLosDeHoy()">Pedidos de hoy</button>
          </div>
        </form>

        <section class="pila">
          <h2 #titulo tabindex="-1">Pedidos</h2>
          <div role="status">
            @if (cargando()) {
              <p>Cargando pedidos…</p>
            } @else if (pagina(); as actual) {
              @if (actual.totalDePedidos === 0) {
                <p>No hay pedidos que cumplan los filtros.</p>
              } @else {
                <p>
                  {{ actual.totalDePedidos }}
                  {{ actual.totalDePedidos === 1 ? 'pedido' : 'pedidos' }}
                </p>
              }
            }
          </div>
          <div role="alert">
            @if (fallo(); as mensaje) {
              <div class="aviso">
                <p>{{ mensaje }}</p>
                <button type="button" (click)="reintentar()">Reintentar</button>
              </div>
            }
          </div>
          @if (pagina(); as actual) {
            @if (actual.pedidos.length) {
              <table class="tarjeta">
                <thead>
                  <tr>
                    <th scope="col">Número</th>
                    <th scope="col">Fecha y hora</th>
                    <th scope="col">Cliente</th>
                    <th scope="col">Estado</th>
                    <th scope="col" class="valor">Total</th>
                    <td></td>
                  </tr>
                </thead>
                <tbody>
                  @for (pedido of actual.pedidos; track pedido.id) {
                    <tr>
                      <th scope="row">{{ pedido.numero }}</th>
                      <td>{{ fechaYHora(pedido.registradoEn) }}</td>
                      <td>{{ pedido.cliente }}</td>
                      <td>{{ textoDeEstado[pedido.estado] }}</td>
                      <td class="valor">{{ pesos(pedido.total) }}</td>
                      <td class="valor">
                        <button
                          #boton
                          type="button"
                          [attr.aria-label]="'Ver detalle del pedido ' + pedido.numero"
                          (click)="abrirDetalle(pedido, boton)"
                        >
                          Ver detalle
                        </button>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            }
            @if (actual.totalDePaginas > 1) {
              <nav class="fila" aria-label="Páginas del historial">
                <button
                  type="button"
                  [disabled]="actual.pagina === 1"
                  (click)="irA(actual.pagina - 1)"
                >
                  Anterior
                </button>
                <p>Página {{ actual.pagina }} de {{ actual.totalDePaginas }}</p>
                <button
                  type="button"
                  [disabled]="actual.pagina === actual.totalDePaginas"
                  (click)="irA(actual.pagina + 1)"
                >
                  Siguiente
                </button>
              </nav>
            }
          }
        </section>
      </div>
      @if (detalle(); as abierto) {
        <app-ventana-de-detalle [pedido]="abierto.pedido" (cerrada)="cerrarDetalle()" />
      }
    </main>
  `,
  styles: `
    main {
      padding: var(--espacio);
    }

    .filtros {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: var(--espacio);
    }

    .error {
      color: var(--peligro);
      font-weight: 600;
    }

    table {
      width: 100%;
      border-collapse: collapse;
    }

    th,
    td {
      padding: var(--espacio-s);
      text-align: start;
    }

    tbody tr {
      border-top: 1px solid var(--borde);
    }

    .valor {
      text-align: end;
      white-space: nowrap;
    }

    nav {
      justify-content: center;
    }
  `,
})
export class PaginaHistorial {
  private readonly historial = inject(HistorialEnPantalla);
  private readonly titulo = viewChild.required<ElementRef<HTMLElement>>('titulo');

  protected readonly estados = Object.keys(TEXTO_DE_ESTADO) as EstadoPedido[];
  protected readonly textoDeEstado = TEXTO_DE_ESTADO;
  protected readonly fechaYHora = fechaYHora;
  protected readonly pesos = pesos;

  // Lo escrito en los filtros. Se aplica al buscar
  protected readonly desde = signal('');
  protected readonly hasta = signal('');
  protected readonly estado = signal<EstadoPedido | null>(null);
  protected readonly cliente = signal('');
  protected readonly errorDesde = signal<string | null>(null);
  protected readonly errorHasta = signal<string | null>(null);

  protected readonly cargando = computed(() => this.historial.resultado().tipo === 'cargando');
  protected readonly pagina = computed(() => {
    const resultado = this.historial.resultado();
    return resultado.tipo === 'pagina' ? resultado.pagina : null;
  });
  protected readonly fallo = computed(() => {
    const resultado = this.historial.resultado();
    return resultado.tipo === 'fallo' ? resultado.mensaje : null;
  });

  protected readonly detalle = signal<{ pedido: Pedido; boton: HTMLButtonElement } | null>(null);

  constructor() {
    this.verLosDeHoy();
  }

  protected verLosDeHoy(): void {
    const hoy = hoyEnColombia();
    this.desde.set(hoy);
    this.hasta.set(hoy);
    this.estado.set(null);
    this.cliente.set('');
    this.consultar();
  }

  protected buscar(evento: Event): void {
    evento.preventDefault();
    this.consultar();
  }

  protected elegirEstado(valor: string): void {
    this.estado.set(this.estados.find((estado) => estado === valor) ?? null);
  }

  protected irA(pagina: number): void {
    this.historial.irA(pagina);
    this.enfocarResultados();
  }

  protected reintentar(): void {
    this.historial.reintentar();
    this.enfocarResultados();
  }

  protected abrirDetalle(pedido: Pedido, boton: HTMLButtonElement): void {
    this.detalle.set({ pedido, boton });
  }

  protected cerrarDetalle(): void {
    const boton = this.detalle()?.boton;
    this.detalle.set(null);
    // Safari no enfoca los botones al pulsarlos, así que la ventana no sabría a cuál volver
    boton?.focus();
  }

  private consultar(): void {
    const desde = this.desde();
    const hasta = this.hasta();
    this.errorDesde.set(
      !desde
        ? 'Escribe la fecha inicial.'
        : hasta && desde > hasta
          ? 'La fecha inicial no puede ser posterior a la final.'
          : null,
    );
    this.errorHasta.set(hasta ? null : 'Escribe la fecha final.');
    if (this.errorDesde() || this.errorHasta()) {
      return;
    }
    this.historial.buscar({ desde, hasta, estado: this.estado(), cliente: this.cliente().trim() });
  }

  /** El botón pulsado desaparece durante la consulta. */
  private enfocarResultados(): void {
    this.titulo().nativeElement.focus();
  }
}
