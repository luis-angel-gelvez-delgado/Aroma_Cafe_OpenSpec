import { TestRequest } from '@angular/common/http/testing';
import { PantallaDePrueba } from '../pedidos/pantalla-de-prueba';
import { CROISSANT, LATTE, crearPedido } from '../pedidos/pruebas';
import { Pedido } from '../pedidos/tipos';
import { Estacion } from '../sesion/sesion';

// `pantalla.cerrar()` comprueba que no queden solicitudes sin revisar.
describe('Historial de pedidos', () => {
  let pantalla: PantallaDePrueba;

  const HOY = { desde: '2026-12-17', hasta: '2026-12-17', pagina: '1' };
  const PAGO = { valorRecibido: 20000, cambio: 7000, pagadoEn: '2026-12-17T15:06:00Z' };
  const entregado = crearPedido(7, {
    cliente: 'Marta',
    estado: 'ENTREGADO',
    registradoEn: '2026-12-17T15:05:00Z',
    pago: PAGO,
  });

  const consulta = () =>
    pantalla.http.expectOne(
      ({ url, method }) => url === '/api/pedidos/historial' && method === 'GET',
    );
  const sinConsultas = () =>
    pantalla.http.expectNone(({ url }) => url === '/api/pedidos/historial');
  const parametros = ({ request }: TestRequest) =>
    Object.fromEntries(request.params.keys().map((clave) => [clave, request.params.get(clave)]));
  const responder = (
    solicitud: TestRequest,
    pedidos: Pedido[],
    { pagina = 1, totalDePaginas = pedidos.length ? 1 : 0, totalDePedidos = pedidos.length } = {},
  ) => pantalla.responder(solicitud, { pedidos, pagina, totalDePaginas, totalDePedidos });

  const abrir = async (pedidos: Pedido[] = [entregado], estacion: Estacion = 'CAJA') => {
    pantalla = await PantallaDePrueba.abrir('/historial', estacion);
    await responder(consulta(), pedidos);
  };
  const abrirPaginado = async () => {
    pantalla = await PantallaDePrueba.abrir('/historial');
    await responder(consulta(), [entregado], { totalDePaginas: 3, totalDePedidos: 45 });
  };
  const elegirEstado = async (valor: string) => {
    const lista = pantalla.raiz.querySelector('select')!;
    lista.value = valor;
    lista.dispatchEvent(new Event('change'));
    await pantalla.avanzar();
  };
  const filas = () => pantalla.textos('tbody tr');
  const ventana = () => pantalla.raiz.querySelector('dialog');

  beforeEach(() => {
    // jsdom no implementa la ventana: aquí solo se abre y se cierra
    HTMLDialogElement.prototype.showModal = function () {
      this.open = true;
    };
    HTMLDialogElement.prototype.close = function () {
      this.open = false;
      this.dispatchEvent(new Event('close'));
    };
  });

  afterEach(() => {
    pantalla.cerrar();
    vi.unstubAllEnvs();
  });

  describe('al abrir', () => {
    it.each<Estacion>(['CAJA', 'COCINA'])('%s ve los pedidos de hoy', async (estacion) => {
      pantalla = await PantallaDePrueba.abrir('/historial', estacion);
      expect(pantalla.ruta).toBe('/historial');
      expect(pantalla.control('Desde').value).toBe('2026-12-17');
      expect(pantalla.control('Hasta').value).toBe('2026-12-17');
      expect(pantalla.raiz.querySelector('select')!.value).toBe('');
      expect(pantalla.texto()).toContain('Cargando pedidos…');
      expect(pantalla.texto()).not.toContain('No hay pedidos');
      const solicitud = consulta();
      expect(parametros(solicitud)).toEqual(HOY);

      await responder(solicitud, [entregado]);
      expect(pantalla.textos('tbody th, tbody td')).toEqual([
        '7',
        '17/12/2026, 10:05 a. m.',
        'Marta',
        'Entregado',
        '$13.000',
        'Ver detalle',
      ]);
      expect(pantalla.textos('[role="status"]')).toContain('1 pedido');
      expect(pantalla.texto()).not.toContain('Cargando');
    });

    it('usa el día de Colombia aunque el dispositivo esté en otra zona horaria', async () => {
      await abrir();
      vi.stubEnv('TZ', 'Europe/Madrid');
      vi.setSystemTime('2026-12-18T03:00:00Z'); // 22:00 del 17 en Colombia
      expect(new Date().getDate()).toBe(18);
      await pantalla.pulsar('Pedidos de hoy');
      expect(parametros(consulta())).toEqual(HOY);
    });

    it('indica que no hay pedidos', async () => {
      await abrir([]);
      expect(pantalla.texto()).toContain('No hay pedidos que cumplan los filtros.');
      expect(pantalla.raiz.querySelector('table')).toBeNull();
      expect(pantalla.botones('Siguiente')).toHaveLength(0);
    });

    it('no vuelve a consultar por su cuenta', async () => {
      await abrir();
      await pantalla.avanzar(60_000);
      document.dispatchEvent(new Event('visibilitychange'));
      sinConsultas();
    });
  });

  describe('filtros', () => {
    it('busca con todos los filtros desde la primera página', async () => {
      await abrirPaginado();
      await pantalla.pulsar('Siguiente');
      await responder(consulta(), [entregado], {
        pagina: 2,
        totalDePaginas: 3,
        totalDePedidos: 45,
      });

      await pantalla.escribir('Desde', '2026-12-01');
      await pantalla.escribir('Hasta', '2026-12-16');
      await elegirEstado('ENTREGADO');
      await pantalla.escribir('Cliente', ' marta ');
      sinConsultas();
      await pantalla.pulsar('Buscar');

      expect(parametros(consulta())).toEqual({
        desde: '2026-12-01',
        hasta: '2026-12-16',
        estado: 'ENTREGADO',
        cliente: 'marta',
        pagina: '1',
      });
      // Los resultados anteriores no se confunden con los nuevos
      expect(filas()).toEqual([]);
    });

    it('ofrece los seis estados y todos', async () => {
      await abrir();
      expect(pantalla.textos('option')).toEqual([
        'Todos',
        'En espera',
        'Pagado',
        'En preparación',
        'Listo para recoger',
        'Entregado',
        'Cancelado',
      ]);
    });

    it('"Pedidos de hoy" quita los filtros', async () => {
      await abrir();
      await pantalla.escribir('Desde', '2026-12-01');
      await elegirEstado('CANCELADO');
      await pantalla.escribir('Cliente', 'marta');
      await pantalla.pulsar('Pedidos de hoy');

      expect(parametros(consulta())).toEqual(HOY);
      expect(pantalla.control('Desde').value).toBe('2026-12-17');
      expect(pantalla.control('Cliente').value).toBe('');
      expect(pantalla.raiz.querySelector('select')!.value).toBe('');
    });

    it.each([
      ['Desde', 'Escribe la fecha inicial.'],
      ['Hasta', 'Escribe la fecha final.'],
    ])('no busca sin la fecha "%s"', async (campo, error) => {
      await abrir();
      await pantalla.escribir(campo, '');
      await pantalla.pulsar('Buscar');
      sinConsultas();
      expect(pantalla.textos('#error-de-fechas')).toEqual([error]);
      expect(pantalla.control(campo).getAttribute('aria-invalid')).toBe('true');
      expect(pantalla.control(campo).getAttribute('aria-describedby')).toBe('error-de-fechas');
    });

    it('no busca con el rango al revés, y el error se retira al corregirlo', async () => {
      await abrir();
      await pantalla.escribir('Desde', '2026-12-18');
      await pantalla.pulsar('Buscar');
      sinConsultas();
      expect(pantalla.textos('#error-de-fechas')).toEqual([
        'La fecha inicial no puede ser posterior a la final.',
      ]);

      await pantalla.escribir('Hasta', '2026-12-18');
      await pantalla.pulsar('Buscar');
      consulta();
      expect(pantalla.textos('#error-de-fechas')).toEqual(['']);
    });

    it('muestra los resultados de la última búsqueda aunque la anterior tarde más', async () => {
      await abrir();
      await pantalla.pulsar('Buscar');
      const primera = consulta();
      await pantalla.escribir('Cliente', 'luz');
      await pantalla.pulsar('Buscar');
      expect(primera.cancelled).toBe(true);
      await responder(consulta(), [crearPedido(2, { cliente: 'Luz' })]);
      expect(filas()).toHaveLength(1);
      expect(filas()[0]).toContain('Luz');
    });

    it('"Buscar" muestra los cambios recientes', async () => {
      await abrir([crearPedido(7, { estado: 'LISTO_PARA_RECOGER' })]);
      expect(filas()[0]).toContain('Listo para recoger');
      await pantalla.pulsar('Buscar');
      await responder(consulta(), [entregado]);
      expect(filas()[0]).toContain('Entregado');
    });
  });

  describe('páginas', () => {
    it('avanza y retrocede con los filtros de la última búsqueda', async () => {
      await abrirPaginado();
      expect(pantalla.texto()).toContain('45 pedidos');
      expect(pantalla.texto()).toContain('Página 1 de 3');
      expect(pantalla.boton('Anterior').disabled).toBe(true);

      await pantalla.escribir('Cliente', 'sin buscar');
      await pantalla.pulsar('Siguiente');
      const segunda = consulta();
      expect(parametros(segunda)).toEqual({ ...HOY, pagina: '2' });
      expect(document.activeElement?.textContent).toBe('Pedidos');
      await responder(segunda, [entregado], { pagina: 2, totalDePaginas: 3, totalDePedidos: 45 });
      expect(pantalla.texto()).toContain('Página 2 de 3');
      expect(pantalla.boton('Anterior').disabled).toBe(false);

      await pantalla.pulsar('Siguiente');
      await responder(consulta(), [entregado], {
        pagina: 3,
        totalDePaginas: 3,
        totalDePedidos: 45,
      });
      expect(pantalla.boton('Siguiente').disabled).toBe(true);

      await pantalla.pulsar('Anterior');
      expect(parametros(consulta())).toEqual({ ...HOY, pagina: '2' });
    });

    it('no ofrece cambiar de página si solo hay una', async () => {
      await abrir();
      expect(pantalla.botones('Siguiente')).toHaveLength(0);
      expect(pantalla.texto()).not.toContain('Página');
    });

    it('muestra la última si la pedida ya no existe', async () => {
      await abrirPaginado();
      await pantalla.pulsar('Siguiente');
      await responder(consulta(), [], { pagina: 2, totalDePaginas: 1, totalDePedidos: 20 });
      const ultima = consulta();
      expect(parametros(ultima)).toEqual(HOY);
      await responder(ultima, [entregado], { totalDePaginas: 1, totalDePedidos: 20 });
      expect(filas()).toHaveLength(1);
    });
  });

  describe('fallos', () => {
    const fallo = () => pantalla.textos('section [role="alert"] p').join();

    it('sin conexión avisa, conserva los filtros y reintenta la misma consulta', async () => {
      await abrir();
      await pantalla.escribir('Cliente', 'marta');
      await pantalla.pulsar('Buscar');
      await pantalla.perderConexion(consulta());
      expect(fallo()).toBe('No se pudieron consultar los pedidos porque el sistema no respondió.');
      expect(filas()).toEqual([]);
      expect(pantalla.texto()).not.toContain('No hay pedidos');
      expect(pantalla.control('Cliente').value).toBe('marta');

      await pantalla.escribir('Cliente', 'luz');
      await pantalla.pulsar('Reintentar');
      const repetida = consulta();
      expect(parametros(repetida)).toEqual({ ...HOY, cliente: 'marta' });
      await responder(repetida, [entregado]);
      expect(fallo()).toBe('');
      expect(filas()).toHaveLength(1);
    });

    it('avisa a los 10 segundos sin respuesta', async () => {
      pantalla = await PantallaDePrueba.abrir('/historial');
      consulta();
      await pantalla.avanzar(10_000);
      expect(fallo()).toContain('No se pudieron consultar los pedidos');
    });

    it('muestra el mensaje de la API', async () => {
      pantalla = await PantallaDePrueba.abrir('/historial');
      await pantalla.rechazar(consulta(), 500, 'ERROR_INTERNO', 'Ocurrió un error en el sistema.');
      expect(fallo()).toBe('Ocurrió un error en el sistema.');
    });

    it('si la sesión terminó lleva a /login con el aviso', async () => {
      pantalla = await PantallaDePrueba.abrir('/historial');
      await pantalla.rechazar(consulta(), 401, 'SESION_REQUERIDA', 'Inicia sesión para continuar');
      expect(pantalla.ruta).toBe('/login');
      expect(pantalla.texto()).toContain('Tu sesión terminó');
    });
  });

  describe('detalle', () => {
    it('muestra los datos, los precios y el pago sin otra consulta', async () => {
      await abrir([{ ...entregado, lineas: [LATTE, CROISSANT], total: 29000 }]);
      await pantalla.pulsar('Ver detalle');

      expect(ventana()!.open).toBe(true);
      const texto = pantalla.texto(ventana()!);
      for (const dato of [
        'Pedido 7',
        'Estado: Entregado',
        '17/12/2026, 10:05 a. m.',
        'Marta',
        'Para llevar',
        '2 × Latte',
        'Grande, Shot extra',
        '$12.000',
        '$24.000',
        '1 × Croissant',
        '$5.000',
      ]) {
        expect(texto).toContain(dato);
      }
      expect(pantalla.textos('dt', ventana()!)).toEqual(['Total', 'Valor recibido', 'Cambio']);
      expect(pantalla.textos('dd', ventana()!)).toEqual(['$29.000', '$20.000', '$7.000']);
      expect(texto).not.toContain('Sin pago registrado');
    });

    it('muestra un cambio de $0 si el pago fue exacto', async () => {
      await abrir([{ ...entregado, pago: { ...PAGO, valorRecibido: 13000, cambio: 0 } }]);
      await pantalla.pulsar('Ver detalle');
      expect(pantalla.textos('dd', ventana()!)).toEqual(['$13.000', '$13.000', '$0']);
    });

    it.each(['CANCELADO', 'EN_ESPERA'] as const)(
      'indica que un pedido en %s no tiene pago y no ofrece acciones',
      async (estado) => {
        await abrir([crearPedido(1, { estado })]);
        await pantalla.pulsar('Ver detalle');
        expect(pantalla.texto(ventana()!)).toContain('Sin pago registrado');
        expect(pantalla.textos('dt', ventana()!)).toEqual(['Total']);
        expect(pantalla.textos('button')).toEqual([
          'Volver a pedidos',
          'Cerrar sesión',
          'Buscar',
          'Pedidos de hoy',
          'Ver detalle',
          'Cerrar',
        ]);
      },
    );

    it('al cerrarlo siguen la página y los filtros, y el foco vuelve al botón', async () => {
      await abrirPaginado();
      await pantalla.escribir('Cliente', 'marta');
      await pantalla.pulsar('Siguiente');
      await responder(consulta(), [crearPedido(8), entregado], {
        pagina: 2,
        totalDePaginas: 3,
        totalDePedidos: 45,
      });
      const boton = pantalla.botones('Ver detalle')[1];
      boton.click();
      await pantalla.avanzar();
      expect(pantalla.texto(ventana()!)).toContain('Pedido 7');
      await pantalla.pulsar('Cerrar');

      expect(ventana()).toBeNull();
      expect(document.activeElement).toBe(boton);
      expect(pantalla.texto()).toContain('Página 2 de 3');
      expect(pantalla.control('Cliente').value).toBe('marta');
    });
  });
});
