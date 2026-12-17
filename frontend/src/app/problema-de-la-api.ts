import { HttpErrorResponse } from '@angular/common/http';

export interface ProblemaDeLaApi {
  estado: number;
  codigo: string;
  detalle: string;
}

/** `null` si el error no trae `codigo`: viene de un intermediario o de la red, y no dice si la petición llegó. */
export function problemaDeLaApi(error: unknown): ProblemaDeLaApi | null {
  if (!(error instanceof HttpErrorResponse) || typeof error.error?.codigo !== 'string') {
    return null;
  }
  return {
    estado: error.status,
    codigo: error.error.codigo,
    detalle: error.error.detail ?? 'El sistema rechazó la acción.',
  };
}

/** La sesión venció, se cerró o se reemplazó. No incluye el rechazo de una contraseña. */
export function esFaltaDeSesion(error: unknown): boolean {
  return problemaDeLaApi(error)?.codigo === 'SESION_REQUERIDA';
}
