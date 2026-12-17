import { Pedido } from './tipos';

const ENTERO = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 });
// El formato sueco es AAAA-MM-DD, igual al de la API
const FECHA_EN_COLOMBIA = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Bogota' });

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

/** El número del pedido, seguido de su fecha si no es del día en Colombia. */
export function numeroDelPedido({ numero, fecha }: Pick<Pedido, 'numero' | 'fecha'>): string {
  if (fecha === FECHA_EN_COLOMBIA.format(new Date())) {
    return `${numero}`;
  }
  return `${numero} (${fecha.split('-').reverse().join('/')})`;
}
