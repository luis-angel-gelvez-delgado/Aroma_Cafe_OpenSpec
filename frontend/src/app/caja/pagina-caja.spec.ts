import { PantallaDePrueba } from '../pedidos/pantalla-de-prueba';
import { CATALOGO, CROISSANT, LATTE, crearPedido } from '../pedidos/pruebas';
import { Pedido } from '../pedidos/tipos';

describe('PaginaCaja', () => {
  let pantalla: PantallaDePrueba;

  const listo = (numero: number, cambios: Partial<Pedido> = {}) =>
    crearPedido(numero, { estado: 'LISTO_PARA_RECOGER', version: 3, ...cambios });
  const enEspera = () => pantalla.seccion('En espera');
  const listos = () => pantalla.seccion('Listos para entregar');
  const tarjeta = (numero: number) => pantalla.seccion(`Pedido ${numero}`);
  const abrir = async (ruta: string) => {
    pantalla = await PantallaDePrueba.abrir(ruta);
    await pantalla.responder(pantalla.solicitud('GET', '/api/catalogo'), CATALOGO);
  };

  afterEach(() => pantalla.cerrar());

  it('se abre desde la dirección raíz', async () => {
    await abrir('/');
    expect(pantalla.textos('h1')).toEqual(['Caja']);
    pantalla.solicitudDeLista();
  });

  describe('listas', () => {
    beforeEach(() => abrir('/caja'));

    it('indican que están cargando y piden solo los pedidos de caja', () => {
      expect(pantalla.texto(enEspera())).toContain('Cargando pedidos…');
      expect(pantalla.texto()).not.toContain('No hay pedidos');
      expect(pantalla.estadosConsultados(pantalla.solicitudDeLista())).toEqual([
        'EN_ESPERA',
        'LISTO_PARA_RECOGER',
      ]);
    });

    it('indican que están vacías', async () => {
      await pantalla.responderLista([]);
      expect(pantalla.texto(enEspera())).toContain('No hay pedidos en espera.');
      expect(pantalla.texto(listos())).toContain('No hay pedidos listos para entregar.');
    });

    it('separan los pedidos por estado, en el orden de la API', async () => {
      await pantalla.responderLista([crearPedido(1), listo(2), crearPedido(3), listo(4)]);
      expect(pantalla.textos('h3', enEspera())).toEqual(['Pedido 1', 'Pedido 3']);
      expect(pantalla.textos('h3', listos())).toEqual(['Pedido 2', 'Pedido 4']);
    });

    it('muestran los datos de cada pedido y sus acciones', async () => {
      await pantalla.responderLista([
        crearPedido(1, { cliente: 'Marta', lineas: [LATTE, CROISSANT], total: 29000 }),
        listo(2, { cliente: 'Pedro', modalidad: 'CONSUMO_EN_LOCAL' }),
      ]);
      const espera = pantalla.texto(tarjeta(1));
      expect(espera).toContain('Marta');
      expect(espera).toContain('Para llevar');
      expect(espera).toContain('Total: $29.000');
      expect(pantalla.textos('li', tarjeta(1))).toEqual([
        '2 × Latte Grande, Shot extra',
        '1 × Croissant',
      ]);
      expect(pantalla.textos('button', tarjeta(1))).toEqual(['Cobrar', 'Editar', 'Cancelar']);

      const terminado = pantalla.texto(tarjeta(2));
      expect(terminado).toContain('Pedro');
      expect(terminado).toContain('Consumir en el local');
      expect(pantalla.textos('li', tarjeta(2))).toEqual(['1 × Croissant']);
      expect(pantalla.textos('button', tarjeta(2))).toEqual(['Entregar']);
    });

    it('muestran la fecha de un pedido de otro día', async () => {
      await pantalla.responderLista([crearPedido(7, { fecha: '2026-12-16' })]);
      expect(pantalla.textos('h3', enEspera())).toEqual(['Pedido 7 (16/12/2026)']);
    });

    it('agregan un pedido terminado por cocina en la siguiente actualización', async () => {
      await pantalla.responderLista([]);
      await pantalla.actualizar([listo(1)]);
      expect(pantalla.textos('h3', listos())).toEqual(['Pedido 1']);
    });
  });

  describe('entrega', () => {
    beforeEach(async () => {
      await abrir('/caja');
      await pantalla.responderLista([listo(1), listo(2)]);
    });

    it('entrega el pedido, que sale de la lista', async () => {
      await pantalla.pulsar('Entregar', tarjeta(1));
      const solicitud = pantalla.solicitud('POST', '/api/pedidos/101/entregar');
      expect(solicitud.request.body).toEqual({ version: 3 });
      await pantalla.responder(solicitud, listo(1, { estado: 'ENTREGADO' }));
      expect(pantalla.textos('h3', listos())).toEqual(['Pedido 2']);
    });

    it('un doble clic envía una sola solicitud y no entrega el pedido siguiente', async () => {
      const boton = pantalla.boton('Entregar', tarjeta(1));
      boton.click();
      boton.click();
      await pantalla.avanzar();
      await pantalla.responder(
        pantalla.solicitud('POST', '/api/pedidos/101/entregar'),
        listo(1, { estado: 'ENTREGADO' }),
      );
      await pantalla.pulsar('Entregar');
      pantalla.http.expectNone('/api/pedidos/102/entregar');
    });

    it('conserva un pedido nuevo a medio escribir', async () => {
      for (const paso of ['Panadería', 'Croissant', 'Agregar al pedido', 'Continuar']) {
        await pantalla.avanzarPaso(paso);
      }
      await pantalla.escribir('Cliente', 'Marta');
      await pantalla.marcar('Para llevar');
      await pantalla.pulsar('Entregar', tarjeta(1));
      await pantalla.responder(
        pantalla.solicitud('POST', '/api/pedidos/101/entregar'),
        listo(1, { estado: 'ENTREGADO' }),
      );
      expect(pantalla.control('Cliente').value).toBe('Marta');
      expect(pantalla.control('Para llevar').checked).toBe(true);
    });
  });

  describe('cancelación', () => {
    beforeEach(async () => {
      await abrir('/caja');
      await pantalla.responderLista([crearPedido(1), crearPedido(2)]);
      await pantalla.pulsar('Cancelar', tarjeta(1));
    });

    it('no envía nada si no se confirma', async () => {
      pantalla.http.expectNone('/api/pedidos/101/cancelar');
      await pantalla.pulsar('No');
      pantalla.http.expectNone('/api/pedidos/101/cancelar');
      expect(pantalla.textos('h3', enEspera())).toEqual(['Pedido 1', 'Pedido 2']);
      expect(pantalla.textos('button', tarjeta(1))).toEqual(['Cobrar', 'Editar', 'Cancelar']);
    });

    it('al confirmarla, el pedido sale de la lista', async () => {
      await pantalla.pulsar('Sí, cancelar');
      const solicitud = pantalla.solicitud('POST', '/api/pedidos/101/cancelar');
      expect(solicitud.request.body).toEqual({ version: 0 });
      await pantalla.responder(solicitud, crearPedido(1, { estado: 'CANCELADO' }));
      expect(pantalla.textos('h3', enEspera())).toEqual(['Pedido 2']);
    });

    it('tras un 409 avisa el estado actual del pedido', async () => {
      await pantalla.pulsar('Sí, cancelar');
      await pantalla.rechazar(
        pantalla.solicitud('POST', '/api/pedidos/101/cancelar'),
        409,
        'ACCION_NO_PERMITIDA',
        'No se puede cancelar',
      );
      await pantalla.responder(
        pantalla.solicitud('GET', '/api/pedidos/101'),
        crearPedido(1, { estado: 'PAGADO' }),
      );
      expect(pantalla.aviso()).toBe('El pedido 1 cambió. Su estado actual es "Pagado".');
      expect(pantalla.textos('h3', enEspera())).toEqual(['Pedido 2']);
    });
  });
});
