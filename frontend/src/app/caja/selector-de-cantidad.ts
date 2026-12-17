import { Component, input, model } from '@angular/core';

const MINIMO = 1;
const MAXIMO = 99;

/** Cantidad de una línea, de 1 a 99. */
@Component({
  selector: 'app-selector-de-cantidad',
  host: { class: 'fila', role: 'group', '[attr.aria-label]': 'etiqueta()' },
  template: `
    <button
      type="button"
      aria-label="Quitar uno"
      [disabled]="cantidad() <= minimo"
      (click)="fijar(cantidad() - 1)"
    >
      −
    </button>
    <input
      #entrada
      inputmode="numeric"
      autocomplete="off"
      [attr.aria-label]="etiqueta()"
      [value]="cantidad()"
      (change)="escribir(entrada)"
    />
    <button
      type="button"
      aria-label="Agregar uno"
      [disabled]="cantidad() >= maximo"
      (click)="fijar(cantidad() + 1)"
    >
      +
    </button>
  `,
  styles: `
    button {
      min-width: var(--alto-control);
    }

    input {
      width: 3.5rem;
      border: 1px solid #8d7b6b;
      border-radius: var(--radio);
      text-align: center;
    }
  `,
})
export class SelectorDeCantidad {
  readonly cantidad = model.required<number>();
  readonly etiqueta = input('Cantidad');

  protected readonly minimo = MINIMO;
  protected readonly maximo = MAXIMO;

  protected fijar(cantidad: number): void {
    this.cantidad.set(Math.min(MAXIMO, Math.max(MINIMO, cantidad)));
  }

  /** Ajusta lo escrito a los límites. Si no es un número, deja la cantidad anterior. */
  protected escribir(entrada: HTMLInputElement): void {
    const texto = entrada.value.trim();
    if (/^\d+$/.test(texto)) {
      this.fijar(Number(texto));
    }
    entrada.value = `${this.cantidad()}`;
  }
}
