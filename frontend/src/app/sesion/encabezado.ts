import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { PedidosEnPantalla } from '../pedidos/pedidos-en-pantalla';
import { Sesion } from './sesion';

/** Título de una pantalla de trabajo y cierre de su sesión. */
@Component({
  selector: 'app-encabezado',
  template: `
    <header>
      <div class="titulo">
        <h1>{{ titulo() }}</h1>
        @if (!confirmando()) {
          <button type="button" [disabled]="desactivado()" (click)="solicitarCierre()">
            Cerrar sesión
          </button>
        }
      </div>
      @if (confirmando()) {
        <div class="fila" role="group" aria-label="Confirmar el cierre de sesión">
          <p class="pregunta">El pedido a medio armar se perderá. ¿Cerrar la sesión?</p>
          <button type="button" class="peligro" [disabled]="desactivado()" (click)="cerrar()">
            Sí, cerrar sesión
          </button>
          <button type="button" (click)="confirmando.set(false)">No</button>
        </div>
      }
    </header>
  `,
  styles: `
    header {
      margin-bottom: var(--espacio);
    }

    /* Conserva el alto sin el botón, para que un doble toque no caiga en "Sí, cerrar sesión" */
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
  /** Hay un pedido nuevo que se perdería al cerrar la sesión. */
  readonly pedidoAMedias = input(false);

  private readonly pantalla = inject(PedidosEnPantalla);
  private readonly sesion = inject(Sesion);
  private readonly router = inject(Router);

  /** La pregunta se retira sola si el pedido se registra o se vacía. */
  protected readonly confirmando = linkedSignal({
    source: this.pedidoAMedias,
    computation: () => false,
  });
  private readonly cerrando = signal(false);
  /** Cerrar durante un pago escondería el cambio que hay que devolver. */
  protected readonly desactivado = computed(() => this.cerrando() || this.pantalla.ocupada());

  protected solicitarCierre(): void {
    if (this.pedidoAMedias()) {
      this.confirmando.set(true);
    } else {
      void this.cerrar();
    }
  }

  protected async cerrar(): Promise<void> {
    if (this.desactivado()) {
      return;
    }
    this.confirmando.set(false);
    this.cerrando.set(true);
    this.pantalla.cerrarAviso();
    try {
      await firstValueFrom(this.sesion.cerrar());
      // La pantalla sigue viva hasta llegar a /login: otra consulta recibiría 401 y avisaría sin motivo
      this.pantalla.detener();
      await this.router.navigateByUrl('/login');
    } catch {
      this.pantalla.avisar('No se pudo cerrar la sesión, que sigue abierta. Inténtalo de nuevo.');
    } finally {
      this.cerrando.set(false);
    }
  }
}
