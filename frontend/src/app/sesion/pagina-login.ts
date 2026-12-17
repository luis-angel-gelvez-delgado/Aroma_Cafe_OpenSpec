import { Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { problemaDeLaApi } from '../problema-de-la-api';
import { Estacion, PANTALLA_DE_ESTACION, SIN_CONEXION, Sesion } from './sesion';

@Component({
  selector: 'app-pagina-login',
  template: `
    <main class="pila">
      <h1>Café Aroma</h1>
      <div role="alert">
        @if (sesion.aviso(); as aviso) {
          <p class="aviso alerta">{{ aviso }}</p>
        }
      </div>
      <form class="tarjeta pila" novalidate (submit)="entrar($event)">
        <h2>Iniciar sesión</h2>
        <fieldset>
          <legend>Estación</legend>
          <div class="fila">
            @for (opcion of estaciones; track opcion.estacion) {
              <label class="opcion">
                <input
                  type="radio"
                  name="cuenta"
                  [value]="opcion.estacion"
                  [checked]="estacion() === opcion.estacion"
                  (change)="estacion.set(opcion.estacion)"
                />
                {{ opcion.nombre }}
              </label>
            }
          </div>
        </fieldset>
        <label class="campo">
          Contraseña
          <input
            #campoClave
            type="password"
            autocomplete="current-password"
            [value]="clave()"
            (input)="clave.set(campoClave.value)"
          />
        </label>
        <div role="alert">
          @if (errores().length) {
            <ul class="errores">
              @for (error of errores(); track error) {
                <li>{{ error }}</li>
              }
            </ul>
          }
        </div>
        <button type="submit" class="principal" [disabled]="enviando()">Entrar</button>
      </form>
    </main>
  `,
  styles: `
    main {
      max-width: 26rem;
      margin: 0 auto;
      padding: var(--espacio-l) var(--espacio);
    }

    h1 {
      text-align: center;
    }

    legend {
      margin-bottom: 0.25rem;
    }

    .opcion {
      flex: 1;
    }

    .errores {
      color: var(--peligro);
      font-weight: 600;
    }
  `,
})
export class PaginaLogin {
  protected readonly sesion = inject(Sesion);
  private readonly router = inject(Router);
  private readonly campoClave = viewChild.required<ElementRef<HTMLInputElement>>('campoClave');

  protected readonly estaciones: { estacion: Estacion; nombre: string }[] = [
    { estacion: 'CAJA', nombre: 'Caja' },
    { estacion: 'COCINA', nombre: 'Cocina' },
  ];
  protected readonly estacion = signal<Estacion | null>(null);
  protected readonly clave = signal('');
  protected readonly errores = signal<string[]>([]);
  protected readonly enviando = signal(false);

  protected async entrar(evento: Event): Promise<void> {
    evento.preventDefault();
    if (this.enviando()) {
      return;
    }
    const estacion = this.estacion();
    const clave = this.clave();
    this.errores.set([
      ...(estacion ? [] : ['Elige la estación.']),
      ...(clave ? [] : ['Escribe la contraseña.']),
    ]);
    if (!estacion || !clave) {
      return;
    }
    this.enviando.set(true);
    this.sesion.descartarAviso();
    try {
      await firstValueFrom(this.sesion.iniciar(estacion, clave));
      await this.router.navigateByUrl(PANTALLA_DE_ESTACION[estacion]);
    } catch (error) {
      this.mostrarFallo(error);
    } finally {
      this.enviando.set(false);
    }
  }

  private mostrarFallo(error: unknown): void {
    const problema = problemaDeLaApi(error);
    this.errores.set([problema?.detalle ?? SIN_CONEXION]);
    if (problema?.codigo === 'CREDENCIALES_INVALIDAS') {
      this.clave.set('');
      this.campoClave().nativeElement.focus();
    }
  }
}
