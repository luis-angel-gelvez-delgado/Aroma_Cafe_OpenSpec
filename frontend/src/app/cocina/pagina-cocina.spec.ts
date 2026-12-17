import { PantallaDePrueba } from '../pedidos/pantalla-de-prueba';
import { CROISSANT, LATTE, crearPedido } from '../pedidos/pruebas';
import { Pedido } from '../pedidos/tipos';

describe('PaginaCocina', () => {
  let pantalla: PantallaDePrueba;

  const pagado = (numero: number, cambios: Partial<Pedido> = {}) =>
    crearPedido(numero, { estado: 'PAGADO', version: 1, ...cambios });
  const enPreparacion = (numero: number) =>
    pagado(numero, { estado: 'EN_PREPARACION', version: 2 });
  const cola = () => pantalla.textos('h2');
  const tarjeta = (numero: number) => pantalla.seccion(`Pedido ${numero}`);

  beforeEach(async () => {
    pantalla = await PantallaDePrueba.abrir('/cocina');
  });

  afterEach(() => pantalla.cerrar());

  it('indica que está cargando y pide solo los pedidos pagados y en preparación', async () => {
    expect(pantalla.texto()).toContain('Cargando pedidos…');
    expect(pantalla.texto()).not.toContain('No hay pedidos');
    const consulta = pantalla.solicitudDeLista();
    expect(pantalla.estadosConsultados(consulta)).toEqual(['PAGADO', 'EN_PREPARACION']);
  });

  it('indica que la cola está vacía', async () => {
    await pantalla.responderLista([]);
    expect(pantalla.texto()).toContain('No hay pedidos por preparar.');
  });

  it('muestra los dos estados en una sola cola, en el orden de la API', async () => {
    await pantalla.responderLista([pagado(2), enPreparacion(1), pagado(3)]);
    expect(cola()).toEqual(['Pedido 2', 'Pedido 1', 'Pedido 3']);
  });

  it('agrega al final un pedido recién pagado en la siguiente actualización', async () => {
    await pantalla.responderLista([pagado(1)]);
    await pantalla.actualizar([pagado(1), pagado(2)]);
    expect(cola()).toEqual(['Pedido 1', 'Pedido 2']);
  });

  it('muestra los datos, el estado y todas las líneas de cada pedido', async () => {
    await pantalla.responderLista([
      pagado(1, { cliente: 'Marta', modalidad: 'CONSUMO_EN_LOCAL', lineas: [LATTE, CROISSANT] }),
      enPreparacion(2),
    ]);
    expect(pantalla.texto(tarjeta(1))).toContain('Marta');
    expect(pantalla.texto(tarjeta(1))).toContain('Consumir en el local');
    expect(pantalla.textos('.estado')).toEqual(['Pagado', 'En preparación']);
    expect(pantalla.textos('li', tarjeta(1))).toEqual([
      '2 × Latte Grande, Shot extra',
      '1 × Croissant',
    ]);
  });

  it('muestra la fecha de un pedido de otro día', async () => {
    await pantalla.responderLista([pagado(7, { fecha: '2026-12-16' }), pagado(1)]);
    expect(cola()).toEqual(['Pedido 7 (16/12/2026)', 'Pedido 1']);
  });

  it('ofrece solo la acción que corresponde al estado', async () => {
    await pantalla.responderLista([pagado(1), enPreparacion(2)]);
    expect(pantalla.textos('button', tarjeta(1))).toEqual(['Empezar']);
    expect(pantalla.textos('button', tarjeta(2))).toEqual(['Listo']);
  });

  it('empieza un pedido, que conserva su lugar, aunque haya otro en preparación', async () => {
    await pantalla.responderLista([pagado(1), enPreparacion(2)]);
    await pantalla.pulsar('Empezar');
    const solicitud = pantalla.solicitud('POST', '/api/pedidos/101/empezar');
    expect(solicitud.request.body).toEqual({ version: 1 });
    await pantalla.responder(solicitud, enPreparacion(1));
    expect(cola()).toEqual(['Pedido 1', 'Pedido 2']);
    expect(pantalla.textos('.estado')).toEqual(['En preparación', 'En preparación']);
    expect(pantalla.botones('Listo')).toHaveLength(2);
  });

  it('termina un pedido, que sale de la cola', async () => {
    await pantalla.responderLista([enPreparacion(1), pagado(2)]);
    await pantalla.pulsar('Listo');
    const solicitud = pantalla.solicitud('POST', '/api/pedidos/101/marcar-listo');
    expect(solicitud.request.body).toEqual({ version: 2 });
    await pantalla.responder(solicitud, pagado(1, { estado: 'LISTO_PARA_RECOGER' }));
    expect(cola()).toEqual(['Pedido 2']);
  });

  it('un doble toque en "Empezar" no marca el pedido como listo', async () => {
    await pantalla.responderLista([pagado(1)]);
    await pantalla.pulsar('Empezar');
    await pantalla.responder(
      pantalla.solicitud('POST', '/api/pedidos/101/empezar'),
      enPreparacion(1),
    );
    await pantalla.pulsar('Listo');
    pantalla.http.expectNone('/api/pedidos/101/marcar-listo');

    await pantalla.avanzar(1_000);
    await pantalla.pulsar('Listo');
    pantalla.solicitud('POST', '/api/pedidos/101/marcar-listo');
  });

  it('un doble toque en "Empezar" con un 409 no marca el pedido como listo', async () => {
    await pantalla.responderLista([pagado(1)]);
    await pantalla.pulsar('Empezar');
    await pantalla.rechazar(
      pantalla.solicitud('POST', '/api/pedidos/101/empezar'),
      409,
      'ACCION_NO_PERMITIDA',
      'No se puede empezar',
    );
    await pantalla.responder(pantalla.solicitud('GET', '/api/pedidos/101'), enPreparacion(1));
    await pantalla.pulsar('Listo');
    pantalla.http.expectNone('/api/pedidos/101/marcar-listo');

    await pantalla.avanzar(1_000);
    await pantalla.pulsar('Listo');
    pantalla.solicitud('POST', '/api/pedidos/101/marcar-listo');
  });

  it('un doble toque en "Listo" no cambia el pedido que ocupa su lugar', async () => {
    await pantalla.responderLista([enPreparacion(1), enPreparacion(2)]);
    await pantalla.pulsar('Listo', tarjeta(1));
    await pantalla.responder(
      pantalla.solicitud('POST', '/api/pedidos/101/marcar-listo'),
      pagado(1, { estado: 'LISTO_PARA_RECOGER' }),
    );
    await pantalla.pulsar('Listo');
    pantalla.http.expectNone('/api/pedidos/102/marcar-listo');
  });

  it('desactiva todos los botones mientras hay una acción en curso', async () => {
    await pantalla.responderLista([pagado(1), enPreparacion(2)]);
    await pantalla.pulsar('Empezar');
    expect(pantalla.boton('Empezar').disabled).toBe(true);
    expect(pantalla.boton('Listo').disabled).toBe(true);
    pantalla.solicitud('POST', '/api/pedidos/101/empezar');
  });

  it('tras un 409 quita de la cola el pedido que otra persona ya terminó y avisa', async () => {
    await pantalla.responderLista([pagado(1), pagado(2)]);
    await pantalla.pulsar('Empezar', tarjeta(1));
    await pantalla.rechazar(
      pantalla.solicitud('POST', '/api/pedidos/101/empezar'),
      409,
      'ACCION_NO_PERMITIDA',
      'No se puede empezar',
    );
    await pantalla.responder(
      pantalla.solicitud('GET', '/api/pedidos/101'),
      pagado(1, { estado: 'LISTO_PARA_RECOGER' }),
    );
    expect(cola()).toEqual(['Pedido 2']);
    expect(pantalla.aviso()).toBe('El pedido 1 cambió. Su estado actual es "Listo para recoger".');
  });
});
