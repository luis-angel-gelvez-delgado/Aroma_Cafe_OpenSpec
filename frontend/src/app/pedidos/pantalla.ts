import { Signal } from '@angular/core';

/** Lo que el encabezado y los avisos necesitan de la pantalla que los muestra. */
export abstract class Pantalla {
  /** Hay una acción en curso, y no se puede salir de la pantalla. */
  abstract readonly ocupada: Signal<boolean>;
  /** `false` si los datos pueden estar atrasados porque falló su actualización automática. */
  abstract readonly conectado: Signal<boolean>;
  abstract readonly aviso: Signal<string | null>;

  abstract avisar(texto: string): void;
  abstract cerrarAviso(): void;
  /** Termina las consultas, incluida la que esté en curso. No se pueden reanudar. */
  abstract detener(): void;
}
