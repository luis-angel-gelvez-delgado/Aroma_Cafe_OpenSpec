import { PantallaDePrueba } from '../pedidos/pantalla-de-prueba';
import { CATALOGO, CROISSANT, LATTE, crearPedido } from '../pedidos/pruebas';
import { Pedido } from '../pedidos/tipos';

describe('Cobro', () => {
  let pantalla: PantallaDePrueba;

  const pedido = crearPedido(1, { cliente: 'Marta', lineas: [LATTE], total: 13000 });
  const pagado = (valorRecibido: number): Pedido => ({
    ...pedido,
    estado: 'PAGADO',
    version: 1,
    pago: { valorRecibido, cambio: valorRecibido - 13000, pagadoEn: '2026-12-17T15:01:00Z' },
  });
  const cobro = () => pantalla.seccion('Cobrar pedido 1');
  const pago = () => pantalla.solicitud('POST', '/api/pedidos/101/pagar');
  const recarga = () => pantalla.solicitud('GET', '/api/pedidos/101');
  const enEspera = () => pantalla.textos('h3', pantalla.seccion('En espera'));
  const cobrar = async (valor: string) => {
    await pantalla.escribir('Valor recibido', valor);
    await pantalla.pulsar('Confirmar pago');
  };

  beforeEach(async () => {
    pantalla = await PantallaDePrueba.abrir('/caja');
    await pantalla.responder(pantalla.solicitud('GET', '/api/catalogo'), CATALOGO);
    await pantalla.responderLista([pedido, crearPedido(2)]);
    await pantalla.pulsar('Cobrar', pantalla.seccion('Pedido 1'));
  });

  afterEach(() => pantalla.cerrar());

  it('muestra los datos del pedido, recibe el foco y bloquea la lista de espera', () => {
    const texto = pantalla.texto(cobro());
    expect(texto).toContain('Marta');
    expect(texto).toContain('2 × Latte Grande, Shot extra');
    expect(texto).toContain('Total: $13.000');
    expect(pantalla.textos('h2').filter((titulo) => titulo === 'Nuevo pedido')).toHaveLength(1);
    expect(() => pantalla.seccion('Nuevo pedido')).toThrow();
    expect(pantalla.botones('Cobrar').map(({ disabled }) => disabled)).toEqual([true, true]);
    expect(document.activeElement?.textContent).toBe('Cobrar pedido 1');
  });

  it.each([
    ['20000', 20000, '$7.000'],
    ['20.000', 20000, '$7.000'],
    ['13000', 13000, '$0'],
  ])('con %s registra %i y muestra un cambio de %s', async (escrito, valorRecibido, cambio) => {
    await cobrar(escrito);
    const solicitud = pago();
    expect(solicitud.request.body).toEqual({ version: 0, valorRecibido });
    await pantalla.responder(solicitud, pagado(valorRecibido));
    expect(pantalla.texto()).toContain(`Cambio: ${cambio}`);
    expect(enEspera()).toEqual(['Pedido 2']);
  });

  it('mantiene el cambio tras una actualización automática, hasta cerrarlo', async () => {
    await cobrar('20000');
    await pantalla.responder(pago(), pagado(20000));
    await pantalla.actualizar([crearPedido(2)]);
    expect(pantalla.texto()).toContain('Cambio: $7.000');
    await pantalla.pulsar('Cerrar cobro');
    expect(pantalla.texto()).not.toContain('Cambio:');
    expect(pantalla.seccion('Nuevo pedido')).toBeTruthy();
  });

  it('un doble clic envía un solo pago y no cierra el cambio', async () => {
    await pantalla.escribir('Valor recibido', '20000');
    const confirmar = pantalla.boton('Confirmar pago');
    confirmar.click();
    confirmar.click();
    await pantalla.avanzar();
    await pantalla.responder(pago(), pagado(20000));
    await pantalla.pulsar('Cerrar cobro');
    expect(pantalla.texto()).toContain('Cambio: $7.000');
  });

  it.each(['', '0', '-5000', '13000.50', '20,5', 'veinte'])(
    'no envía el valor "%s" e indica que no es válido',
    async (valor) => {
      await cobrar(valor);
      expect(pantalla.texto(cobro())).toContain('El valor recibido no es válido.');
    },
  );

  it('con un valor insuficiente muestra el mensaje de la API y permite corregirlo', async () => {
    await cobrar('10000');
    await pantalla.rechazar(pago(), 422, 'PAGO_INSUFICIENTE', 'Faltan $3.000');
    expect(pantalla.aviso()).toBe('Faltan $3.000');
    expect(pantalla.control('Valor recibido').value).toBe('10000');
    await cobrar('13000');
    await pantalla.responder(pago(), pagado(13000));
    expect(pantalla.texto()).toContain('Cambio: $0');
  });

  it('al salir sin cobrar, el pedido sigue en espera', async () => {
    await pantalla.pulsar('Salir sin cobrar');
    expect(enEspera()).toEqual(['Pedido 1', 'Pedido 2']);
    expect(() => cobro()).toThrow();
  });

  it('si el pedido cambió y sigue en espera, muestra lo actual y espera confirmación', async () => {
    await cobrar('20000');
    await pantalla.rechazar(pago(), 409, 'PEDIDO_MODIFICADO', 'Cambió');
    const actual = { ...pedido, lineas: [CROISSANT], total: 5000, version: 4 };
    await pantalla.responder(recarga(), actual);
    expect(pantalla.texto(cobro())).toContain('1 × Croissant');
    expect(pantalla.texto(cobro())).toContain('Total: $5.000');
    expect(pantalla.aviso()).toBe(
      'El pedido 1 cambió. Su estado actual es "En espera". ' +
        'Revisa el total y confirma el pago de nuevo.',
    );
    await pantalla.avanzar(1_000);
    pantalla.http.expectNone('/api/pedidos/101/pagar');
    await pantalla.pulsar('Confirmar pago');
    expect(pago().request.body).toEqual({ version: 4, valorRecibido: 20000 });
  });

  it('si el pedido ya no está en espera, se cierra y avisa su estado', async () => {
    await cobrar('20000');
    await pantalla.rechazar(pago(), 409, 'ACCION_NO_PERMITIDA', 'No se puede');
    await pantalla.responder(recarga(), { ...pedido, estado: 'CANCELADO', version: 1 });
    expect(() => cobro()).toThrow();
    expect(pantalla.aviso()).toBe('El pedido 1 cambió. Su estado actual es "Cancelado".');
    expect(enEspera()).toEqual(['Pedido 2']);
  });

  it('si se pierde la respuesta de un pago registrado, muestra su cambio', async () => {
    await cobrar('20000');
    await pantalla.perderConexion(pago());
    await pantalla.responder(recarga(), pagado(20000));
    expect(pantalla.texto()).toContain('Cambio: $7.000');
    expect(pantalla.aviso()).toBe('');
    expect(enEspera()).toEqual(['Pedido 2']);
  });

  it('si tampoco se pudo recargar, al reintentar muestra el cambio del primer pago', async () => {
    await cobrar('20000');
    await pantalla.perderConexion(pago());
    await pantalla.perderConexion(recarga());
    expect(pantalla.aviso()).toContain('No se pudo confirmar la acción');
    await pantalla.pulsar('Confirmar pago');
    await pantalla.rechazar(pago(), 409, 'ACCION_NO_PERMITIDA', 'Ya está pagado');
    await pantalla.responder(recarga(), pagado(20000));
    expect(pantalla.texto()).toContain('Cambio: $7.000');
  });
});
