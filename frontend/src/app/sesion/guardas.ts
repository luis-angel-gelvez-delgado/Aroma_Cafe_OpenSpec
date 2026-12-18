import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { Estacion, PANTALLA_DE_ESTACION, SIN_CONEXION, Sesion } from './sesion';

/** Deja pasar a las estaciones permitidas, lleva a la otra a su pantalla y, sin sesión, a `/login`. */
export function soloPara(...permitidas: Estacion[]): CanActivateFn {
  return () => {
    const sesion = inject(Sesion);
    const router = inject(Router);
    return sesion.consultar().pipe(
      map((estacion) => {
        if (estacion && permitidas.includes(estacion)) {
          sesion.descartarAviso();
          return true;
        }
        return router.parseUrl(estacion ? PANTALLA_DE_ESTACION[estacion] : '/login');
      }),
      catchError(() => {
        sesion.avisar(SIN_CONEXION);
        return of(router.parseUrl('/login'));
      }),
    );
  };
}

/** Abre `/login`, salvo que haya una sesión: entonces lleva a la pantalla de su estación. */
export const soloSinSesion: CanActivateFn = () => {
  const sesion = inject(Sesion);
  const router = inject(Router);
  // Ya se sabe que no hay sesión o que el sistema no responde: volver a preguntar solo haría esperar
  if (sesion.aviso()) {
    return true;
  }
  return sesion.consultar().pipe(
    map((estacion) => (estacion ? router.parseUrl(PANTALLA_DE_ESTACION[estacion]) : true)),
    catchError(() => {
      sesion.avisar(SIN_CONEXION);
      return of(true);
    }),
  );
};
