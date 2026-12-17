import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { tap } from 'rxjs';
import { esFaltaDeSesion } from '../problema-de-la-api';
import { SESION_TERMINADA, Sesion } from './sesion';

/** Si la sesión terminó, lleva a `/login` con el motivo. El error sigue hasta quien hizo la solicitud. */
export const interceptorDeSesion: HttpInterceptorFn = (solicitud, siguiente) => {
  const sesion = inject(Sesion);
  const router = inject(Router);
  return siguiente(solicitud).pipe(
    tap({
      error: (error) => {
        if (esFaltaDeSesion(error)) {
          sesion.avisar(SESION_TERMINADA);
          void router.navigateByUrl('/login');
        }
      },
    }),
  );
};
