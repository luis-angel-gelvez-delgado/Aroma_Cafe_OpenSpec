import { Pedido } from './tipos';

const ENTERO = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 });
// El formato sueco es AAAA-MM-DD, igual al de la API
const FECHA_EN_COLOMBIA = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Bogota' });
const FECHA_Y_HORA_EN_COLOMBIA = new Intl.DateTimeFormat('es-CO', {
  timeZone: 'America/Bogota',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
});

/** 13000 → `$13.000` */
export function pesos(valor: number): string {
  return `$${ENTERO.format(valor)}`;
}

/** Lee pesos enteros mayores que cero, como `20000` o `20.000`. `null` si el texto no es válido. */
export function leerPesos(texto: string): number | null {
  const limpio = texto.trim();
  if (!/^(\d+|\d{1,3}(\.\d{3})+)$/.test(limpio)) {
    return null;
  }
  return Number(limpio.replaceAll('.', '')) || null;
}

/** El día actual en Colombia, como `2026-12-17`. */
export function hoyEnColombia(): string {
  return FECHA_EN_COLOMBIA.format(new Date());
}

/** Una hora de la API → `17/12/2026, 10:05 a. m.`, en Colombia. */
export function fechaYHora(instante: string): string {
  return FECHA_Y_HORA_EN_COLOMBIA.format(new Date(instante));
}

/** El número del pedido, seguido de su fecha si no es del día en Colombia. */
export function numeroDelPedido({ numero, fecha }: Pick<Pedido, 'numero' | 'fecha'>): string {
  if (fecha === hoyEnColombia()) {
    return `${numero}`;
  }
  return `${numero} (${fecha.split('-').reverse().join('/')})`;
}
