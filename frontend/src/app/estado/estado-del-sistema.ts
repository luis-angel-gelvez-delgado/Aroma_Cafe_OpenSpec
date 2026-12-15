import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, of } from 'rxjs';

interface RespuestaDeEstado {
  status: string;
}

@Injectable({ providedIn: 'root' })
export class EstadoDelSistema {
  private readonly http = inject(HttpClient);

  /** Emite `true` solo si la API responde 200 con `status: UP`. Nunca termina con error. */
  consultarDisponibilidad(): Observable<boolean> {
    return this.http.get<RespuestaDeEstado>('/api/health', { observe: 'response' }).pipe(
      map((respuesta) => respuesta.status === 200 && respuesta.body?.status === 'UP'),
      catchError(() => of(false)),
    );
  }
}
