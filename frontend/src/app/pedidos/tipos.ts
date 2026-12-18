export type EstadoPedido =
  'EN_ESPERA' | 'PAGADO' | 'EN_PREPARACION' | 'LISTO_PARA_RECOGER' | 'ENTREGADO' | 'CANCELADO';
export type Modalidad = 'PARA_LLEVAR' | 'CONSUMO_EN_LOCAL';
export type Tamano = 'PEQUENO' | 'MEDIANO' | 'GRANDE';
export type Adicional = 'DESLACTOSADA' | 'SHOT_EXTRA' | 'SIN_AZUCAR';
export type Categoria = 'BEBIDA_CALIENTE' | 'BEBIDA_FRIA' | 'PANADERIA';

export interface Producto {
  id: number;
  nombre: string;
  categoria: Categoria;
  precioBase: number;
  tamanos: { tamano: Tamano; recargo: number }[];
  adicionales: { adicional: Adicional; recargo: number }[];
}

export interface LineaSolicitada {
  productoId: number;
  tamano: Tamano | null;
  adicionales: Adicional[];
  cantidad: number;
}

export interface Linea extends LineaSolicitada {
  producto: string;
  precioUnitario: number;
  subtotal: number;
}

export interface Pago {
  valorRecibido: number;
  cambio: number;
  pagadoEn: string;
}

export interface Pedido {
  id: number;
  numero: number;
  /** Día del pedido en Colombia, como `2026-12-17`. No se convierte a `Date`. */
  fecha: string;
  registradoEn: string;
  estado: EstadoPedido;
  version: number;
  cliente: string;
  modalidad: Modalidad;
  lineas: Linea[];
  total: number;
  pago: Pago | null;
}

export interface FiltrosDelHistorial {
  /** Primer y último día en Colombia, como `2026-12-17`. */
  desde: string;
  hasta: string;
  /** `null` si se buscan todos. */
  estado: EstadoPedido | null;
  /** Parte del nombre. Vacío si se buscan todos. */
  cliente: string;
}

export interface PaginaDePedidos {
  pedidos: Pedido[];
  /** Empieza en 1. */
  pagina: number;
  totalDePaginas: number;
  totalDePedidos: number;
}

export interface DatosDelPedido {
  cliente: string;
  modalidad: Modalidad;
  lineas: LineaSolicitada[];
}

/** Lo que identifica un pedido y la versión que se vio de él. */
export type PedidoConsultado = Pick<Pedido, 'id' | 'version'>;
