import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Pantalla } from '../pedidos/pantalla';
import { Sesion } from './sesion';

type Salida = 'cierre' | 'historial';

const CONFIRMACION: Record<Salida, { pregunta: string; aceptar: string }> = {
  cierre: { pregunta: '¿Cerrar la sesión?', aceptar: 'Sí, cerrar sesión' },
  historial: { pregunta: '¿Ir al historial?', aceptar: 'Sí, ir al historial' },
};

/** Título de una pantalla, paso entre los pedidos y el historial, y cierre de la sesión. */
@Component({
  selector: 'app-encabezado',
  template: `
    <header>
      <div class="titulo">
        <h1>{{ titulo() }}</h1>
        @if (!porConfirmar()) {
          <div class="fila">
            @if (enHistorial()) {
              <button type="button" [disabled]="desactivado()" (click)="volver()">
                Volver a pedidos
              </button>
            } @else {
              <button type="button" [disabled]="desactivado()" (click)="solicitar('historial')">
                Historial
              </button>
            }
            <button type="button" [disabled]="desactivado()" (click)="solicitar('cierre')">
              Cerrar sesión
            </button>
          </div>
        }
      </div>
      @if (porConfirmar(); as salida) {
        <div class="fila" role="group" aria-labelledby="pregunta-al-salir">
          <p id="pregunta-al-salir" class="pregunta">
            El pedido a medio armar se perderá. {{ confirmacion[salida].pregunta }}
          </p>
          <button type="button" class="peligro" [disabled]="desactivado()" (click)="salir(salida)">
            {{ confirmacion[salida].aceptar }}
          </button>
          <button type="button" (click)="porConfirmar.set(null)">No</button>
        </div>
      }
    </header>
  `,
  styles: `
    header {
      margin-bottom: var(--espacio);
    }

    /* Conserva el alto sin los botones, para que un doble toque no caiga en la confirmación */
    .titulo {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--espacio);
      min-height: var(--alto-control);
    }

    .pregunta {
      flex-basis: 100%;
    }
  `,
})
export class Encabezado {
  readonly titulo = input.required<string>();
  /** Ofrece volver a los pedidos en lugar de ir al historial. */
  readonly enHistorial = input(false);
  /** Hay un pedido nuevo que se perdería al salir de la pantalla. */
  readonly pedidoAMedias = input(false);

  private readonly pantalla = inject(Pantalla);
  private readonly sesion = inject(Sesion);
  private readonly router = inject(Router);

  /** La pregunta se retira sola si el pedido se registra o se vacía. */
  protected readonly porConfirmar = linkedSignal<boolean, Salida | null>({
    source: this.pedidoAMedias,
    computation: () => null,
  });
  protected readonly confirmacion = CONFIRMACION;
  private readonly saliendo = signal(false);
  /** Salir durante un pago escondería el cambio que hay que devolver. */
  protected readonly desactivado = computed(() => this.saliendo() || this.pantalla.ocupada());

  protected solicitar(salida: Salida): void {
    if (this.pedidoAMedias()) {
      this.porConfirmar.set(salida);
    } else {
      void this.salir(salida);
    }
  }

  protected async salir(salida: Salida): Promise<void> {
    if (this.desactivado()) {
      return;
    }
    this.porConfirmar.set(null);
    this.saliendo.set(true);
    this.pantalla.cerrarAviso();
    try {
      await (salida === 'cierre' ? this.cerrarSesion() : this.router.navigateByUrl('/historial'));
    } finally {
      this.saliendo.set(false);
    }
  }

  /** La dirección raíz lleva a cada estación a su pantalla. */
  protected volver(): void {
    void this.router.navigateByUrl('/');
  }

  private async cerrarSesion(): Promise<void> {
    try {
      await firstValueFrom(this.sesion.cerrar());
      // La pantalla sigue viva hasta llegar a /login: otra consulta recibiría 401 y avisaría sin motivo
      this.pantalla.detener();
      await this.router.navigateByUrl('/login');
    } catch {
      this.pantalla.avisar('No se pudo cerrar la sesión, que sigue abierta. Inténtalo de nuevo.');
    }
  }
}
