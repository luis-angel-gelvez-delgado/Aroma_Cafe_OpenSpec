import { fechaYHora, hoyEnColombia, leerPesos, numeroDelPedido, pesos } from './formato';
import {
  TEXTO_DE_ADICIONAL,
  TEXTO_DE_CATEGORIA,
  TEXTO_DE_ESTADO,
  TEXTO_DE_MODALIDAD,
  TEXTO_DE_TAMANO,
  opcionesDeLinea,
} from './textos';

describe('formato', () => {
  it('muestra los pesos con separador de miles y sin decimales', () => {
    expect([0, 500, 4000, 13000, 1234567].map(pesos)).toEqual([
      '$0',
      '$500',
      '$4.000',
      '$13.000',
      '$1.234.567',
    ]);
  });

  it.each([
    ['20000', 20000],
    ['20.000', 20000],
    ['1.234.567', 1234567],
    [' 13000 ', 13000],
  ])('lee "%s" como %i', (texto, valor) => expect(leerPesos(texto)).toBe(valor));

  it.each(['', ' ', '0', '-5000', '20.5', '2.00', '20,5', '13000.50', 'veinte', '20k', '1e5'])(
    'no admite "%s" como valor en pesos',
    (texto) => expect(leerPesos(texto)).toBeNull(),
  );
});

describe('fecha y hora', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it.each([
    ['2026-12-17T15:05:00Z', '17/12/2026, 10:05 a. m.'],
    ['2026-12-17T20:30:59.999Z', '17/12/2026, 3:30 p. m.'],
    ['2026-12-18T04:30:00Z', '17/12/2026, 11:30 p. m.'],
    ['2026-12-17T17:00:00Z', '17/12/2026, 12:00 p. m.'],
    ['2026-01-05T05:00:00Z', '05/01/2026, 12:00 a. m.'],
  ])('muestra %s en la hora de Colombia', (instante, esperada) => {
    vi.stubEnv('TZ', 'Europe/Madrid');
    // El navegador separa "a. m." con espacios que no permiten un salto de línea
    expect(fechaYHora(instante).replace(/\s/g, ' ')).toBe(esperada);
  });

  it('hoy es el día de Colombia', () => {
    vi.useFakeTimers({ now: new Date('2026-12-18T03:00:00Z') });
    expect(hoyEnColombia()).toBe('2026-12-17');
  });
});

describe('número del pedido', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it('agrega la fecha a un pedido de un día anterior', () => {
    vi.setSystemTime('2026-12-17T15:00:00Z');
    expect(numeroDelPedido({ numero: 7, fecha: '2026-12-16' })).toBe('7 (16/12/2026)');
  });

  it('muestra solo el número de un pedido del día', () => {
    vi.setSystemTime('2026-12-17T15:00:00Z');
    expect(numeroDelPedido({ numero: 7, fecha: '2026-12-17' })).toBe('7');
  });

  it('usa el día de Colombia aunque el dispositivo esté en otra zona horaria', () => {
    vi.stubEnv('TZ', 'Europe/Madrid');
    vi.setSystemTime('2026-12-17T03:00:00Z'); // 22:00 del 16 en Colombia
    expect(new Date().getDate()).toBe(17);
    expect(numeroDelPedido({ numero: 7, fecha: '2026-12-16' })).toBe('7');
  });
});

describe('textos', () => {
  it('traduce cada código de la API', () => {
    expect(TEXTO_DE_ESTADO).toEqual({
      EN_ESPERA: 'En espera',
      PAGADO: 'Pagado',
      EN_PREPARACION: 'En preparación',
      LISTO_PARA_RECOGER: 'Listo para recoger',
      ENTREGADO: 'Entregado',
      CANCELADO: 'Cancelado',
    });
    expect(TEXTO_DE_MODALIDAD).toEqual({
      PARA_LLEVAR: 'Para llevar',
      CONSUMO_EN_LOCAL: 'Consumir en el local',
    });
    expect(TEXTO_DE_TAMANO).toEqual({ PEQUENO: 'Pequeño', MEDIANO: 'Mediano', GRANDE: 'Grande' });
    expect(TEXTO_DE_ADICIONAL).toEqual({
      DESLACTOSADA: 'Deslactosada',
      SHOT_EXTRA: 'Shot extra',
      SIN_AZUCAR: 'Sin azúcar',
    });
    expect(TEXTO_DE_CATEGORIA).toEqual({
      BEBIDA_CALIENTE: 'Bebidas calientes',
      BEBIDA_FRIA: 'Bebidas frías',
      PANADERIA: 'Panadería',
    });
  });

  it('describe las opciones de una línea', () => {
    expect(opcionesDeLinea({ tamano: 'GRANDE', adicionales: ['SHOT_EXTRA'] })).toBe(
      'Grande, Shot extra',
    );
    expect(opcionesDeLinea({ tamano: null, adicionales: [] })).toBe('');
  });
});
