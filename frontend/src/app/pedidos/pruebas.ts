import { Linea, Pedido, Producto } from './tipos';

// Datos de ejemplo para las pruebas. La aplicación no importa este archivo.

export const LATTE: Linea = {
  productoId: 4,
  producto: 'Latte',
  tamano: 'GRANDE',
  adicionales: ['SHOT_EXTRA'],
  cantidad: 2,
  precioUnitario: 12000,
  subtotal: 24000,
};

export const CROISSANT: Linea = {
  productoId: 8,
  producto: 'Croissant',
  tamano: null,
  adicionales: [],
  cantidad: 1,
  precioUnitario: 5000,
  subtotal: 5000,
};

/** Pedido del 17/12/2026 con el identificador igual a 100 más su número. */
export function crearPedido(numero: number, cambios: Partial<Pedido> = {}): Pedido {
  return {
    id: 100 + numero,
    numero,
    fecha: '2026-12-17',
    registradoEn: '2026-12-17T15:00:00Z',
    estado: 'EN_ESPERA',
    version: 0,
    cliente: `Cliente ${numero}`,
    modalidad: 'PARA_LLEVAR',
    lineas: [CROISSANT],
    total: 13000,
    pago: null,
    ...cambios,
  };
}

export const HOY = '2026-12-17T15:00:00Z';

export const CATALOGO: Producto[] = [
  {
    id: 4,
    nombre: 'Latte',
    categoria: 'BEBIDA_CALIENTE',
    precioBase: 7000,
    tamanos: [
      { tamano: 'PEQUENO', recargo: 0 },
      { tamano: 'MEDIANO', recargo: 1500 },
      { tamano: 'GRANDE', recargo: 3000 },
    ],
    adicionales: [
      { adicional: 'DESLACTOSADA', recargo: 1000 },
      { adicional: 'SHOT_EXTRA', recargo: 2000 },
      { adicional: 'SIN_AZUCAR', recargo: 0 },
    ],
  },
  {
    id: 7,
    nombre: 'Té Helado',
    categoria: 'BEBIDA_FRIA',
    precioBase: 7000,
    tamanos: [
      { tamano: 'MEDIANO', recargo: 0 },
      { tamano: 'GRANDE', recargo: 1500 },
    ],
    adicionales: [
      { adicional: 'DESLACTOSADA', recargo: 1000 },
      { adicional: 'SHOT_EXTRA', recargo: 2000 },
    ],
  },
  {
    id: 8,
    nombre: 'Croissant',
    categoria: 'PANADERIA',
    precioBase: 5000,
    tamanos: [],
    adicionales: [],
  },
];
