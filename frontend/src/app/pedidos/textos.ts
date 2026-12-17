import { Adicional, Categoria, EstadoPedido, Linea, Modalidad, Tamano } from './tipos';

export const TEXTO_DE_ESTADO: Record<EstadoPedido, string> = {
  EN_ESPERA: 'En espera',
  PAGADO: 'Pagado',
  EN_PREPARACION: 'En preparación',
  LISTO_PARA_RECOGER: 'Listo para recoger',
  ENTREGADO: 'Entregado',
  CANCELADO: 'Cancelado',
};

export const TEXTO_DE_MODALIDAD: Record<Modalidad, string> = {
  PARA_LLEVAR: 'Para llevar',
  CONSUMO_EN_LOCAL: 'Consumir en el local',
};

export const TEXTO_DE_TAMANO: Record<Tamano, string> = {
  PEQUENO: 'Pequeño',
  MEDIANO: 'Mediano',
  GRANDE: 'Grande',
};

export const TEXTO_DE_ADICIONAL: Record<Adicional, string> = {
  DESLACTOSADA: 'Deslactosada',
  SHOT_EXTRA: 'Shot extra',
  SIN_AZUCAR: 'Sin azúcar',
};

export const TEXTO_DE_CATEGORIA: Record<Categoria, string> = {
  BEBIDA_CALIENTE: 'Bebidas calientes',
  BEBIDA_FRIA: 'Bebidas frías',
  PANADERIA: 'Panadería',
};

/** Tamaño y adicionales de una línea, como "Grande, Shot extra". Vacío si no tiene. */
export function opcionesDeLinea({ tamano, adicionales }: Pick<Linea, 'tamano' | 'adicionales'>) {
  return [
    ...(tamano ? [TEXTO_DE_TAMANO[tamano]] : []),
    ...adicionales.map((adicional) => TEXTO_DE_ADICIONAL[adicional]),
  ].join(', ');
}
