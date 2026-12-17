import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, map, switchMap, tap, timeout } from 'rxjs';

const LIMITE_SIN_RESPUESTA = 10_000;

export type Estacion = 'CAJA' | 'COCINA';

export const PANTALLA_DE_ESTACION: Record<Estacion, string> = {
  CAJA: '/caja',
  COCINA: '/cocina',
};

export const SIN_CONEXION = 'No hay conexión con el sistema. Inténtalo de nuevo.';
export const SESION_TERMINADA =
  'Tu sesión terminó porque venció o porque se inició en otro equipo. Inicia sesión de nuevo.';

interface RespuestaDeSesion {
  estacion: Estacion | null;
}

/** Sesión en la API. Cada solicitud falla si pasa 10 segundos sin respuesta. */
@Injectable({ providedIn: 'root' })
export class Sesion {
  private readonly http = inject(HttpClient);

  private readonly _aviso = signal<string | null>(null);
  /** Por qué se llegó a `/login`. Se descarta al intentar entrar. */
  readonly aviso = this._aviso.asReadonly();

  /** Estación de la sesión actual, o `null` si no hay una. */
  consultar(): Observable<Estacion | null> {
    return this.http.get<RespuestaDeSesion>('/api/sesion').pipe(
      timeout(LIMITE_SIN_RESPUESTA),
      map(({ estacion }) => estacion),
    );
  }

  iniciar(cuenta: Estacion, clave: string): Observable<void> {
    const credenciales = new HttpParams({ fromObject: { cuenta, clave } });
    // La consulta entrega el token que exige el inicio de sesión: el anterior se borró al cerrarla
    return this.consultar().pipe(
      switchMap(() =>
        this.http
          .post<RespuestaDeSesion>('/api/sesion', credenciales)
          .pipe(timeout(LIMITE_SIN_RESPUESTA)),
      ),
      map(() => undefined),
    );
  }

  cerrar(): Observable<void> {
    return this.http.delete<void>('/api/sesion').pipe(
      timeout(LIMITE_SIN_RESPUESTA),
      // Una consulta en curso pudo recibir 401 justo antes de terminar el cierre
      tap(() => this.descartarAviso()),
    );
  }

  avisar(texto: string): void {
    this._aviso.set(texto);
  }

  descartarAviso(): void {
    this._aviso.set(null);
  }
}
