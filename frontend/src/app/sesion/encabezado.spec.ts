import { PantallaDePrueba } from '../pedidos/pantalla-de-prueba';
import { CATALOGO, crearPedido } from '../pedidos/pruebas';

describe('Encabezado', () => {
  let pantalla: PantallaDePrueba;

  const PREGUNTA = 'El pedido a medio armar se perderá. ¿Cerrar la sesión?';
  const FALLO = 'No se pudo cerrar la sesión, que sigue abierta. Inténtalo de nuevo.';
  const cierre = () => pantalla.solicitud('DELETE', '/api/sesion');
  const sinCierre = () => pantalla.http.expectNone({ method: 'DELETE', url: '/api/sesion' });
  /** La API confirma el cierre, y la guarda de /login comprueba que ya no hay sesión. */
  const confirmarElCierre = async () => {
    cierre().flush(null, { status: 204, statusText: 'No Content' });
    await pantalla.avanzar();
    await pantalla.responder(pantalla.solicitud('GET', '/api/sesion'), { estacion: null });
    expect(pantalla.ruta).toBe('/login');
    expect(pantalla.boton('Entrar')).toBeTruthy();
  };
  const pasos = async (...nombres: string[]) => {
    for (const nombre of nombres) {
      await pantalla.avanzarPaso(nombre);
    }
  };
  const agregarUnCroissant = () => pasos('Panadería', 'Croissant', 'Agregar al pedido');
  const irALosDatos = async () => {
    await agregarUnCroissant();
    await pasos('Continuar');
  };
  const quitarLaLinea = async () => {
    pantalla.raiz.querySelector<HTMLButtonElement>('[aria-label="Quitar la línea 1"]')!.click();
    await pantalla.avanzar();
  };

  const comprobarQuePregunta = async () => {
    await pantalla.pulsar('Cerrar sesión');
    sinCierre();
    expect(pantalla.texto()).toContain(PREGUNTA);
  };
  const comprobarQueCierraDirecto = async () => {
    await pantalla.pulsar('Cerrar sesión');
    expect(pantalla.texto()).not.toContain(PREGUNTA);
    await confirmarElCierre();
  };

  afterEach(() => pantalla.cerrar());

  describe('en cocina', () => {
    const pagado = crearPedido(1, { estado: 'PAGADO', version: 1 });

    beforeEach(async () => {
      pantalla = await PantallaDePrueba.abrir('/cocina');
      await pantalla.responderLista([pagado]);
    });

    it('cierra la sesión sin preguntar, y volver atrás no abre la pantalla', async () => {
      await comprobarQueCierraDirecto();
      await pantalla.navegar('/cocina', (consulta) => consulta.flush({ estacion: null }));
      expect(pantalla.ruta).toBe('/login');
      await pantalla.avanzar(60_000);
    });

    it('un 401 posterior al cierre no avisa que la sesión terminó', async () => {
      await pantalla.pulsar('Cerrar sesión');
      const confirmacion = cierre();
      await pantalla.avanzar(4_000);
      const lista = pantalla.solicitudDeLista();
      confirmacion.flush(null, { status: 204, statusText: 'No Content' });
      await pantalla.avanzar();

      // Cancelada, la respuesta 401 de la API ya no llega a la aplicación
      if (!lista.cancelled) {
        await pantalla.rechazar(lista, 401, 'SESION_REQUERIDA', 'Inicia sesión para continuar');
      }
      // Tampoco se envía otra mientras la guarda de /login espera respuesta
      await pantalla.avanzar(8_000);
      await pantalla.responder(pantalla.solicitud('GET', '/api/sesion'), { estacion: null });
      expect(pantalla.ruta).toBe('/login');
      expect(pantalla.texto()).not.toContain('Tu sesión terminó');
    });

    it('un doble clic envía un solo cierre', async () => {
      const boton = pantalla.boton('Cerrar sesión');
      boton.click();
      boton.click();
      await pantalla.avanzar();
      expect(boton.disabled).toBe(true);
      cierre();
    });

    it('si se pierde la conexión avisa y la pantalla sigue abierta', async () => {
      await pantalla.pulsar('Cerrar sesión');
      await pantalla.perderConexion(cierre());
      expect(pantalla.ruta).toBe('/cocina');
      expect(pantalla.aviso()).toBe(FALLO);
      expect(pantalla.textos('h2')).toEqual(['Pedido 1']);

      await comprobarQueCierraDirecto();
    });

    it('avisa a los 10 segundos sin respuesta', async () => {
      await pantalla.pulsar('Cerrar sesión');
      cierre();
      await pantalla.avanzar(4_000);
      await pantalla.responderLista([pagado]);
      await pantalla.avanzar(4_000);
      await pantalla.responderLista([pagado]);
      expect(pantalla.aviso()).toBe('');
      await pantalla.avanzar(2_000);
      expect(pantalla.aviso()).toBe(FALLO);
      expect(pantalla.boton('Cerrar sesión').disabled).toBe(false);
    });
  });

  describe('en el historial', () => {
    const consulta = () => pantalla.http.expectOne(({ url }) => url === '/api/pedidos/historial');

    beforeEach(async () => {
      pantalla = await PantallaDePrueba.abrir('/historial', 'COCINA');
    });

    it('cierra la sesión sin preguntar y cancela la consulta en curso', async () => {
      const enCurso = consulta();
      await comprobarQueCierraDirecto();
      expect(enCurso.cancelled).toBe(true);
    });

    it('si el cierre falla avisa y el historial sigue abierto', async () => {
      consulta();
      await pantalla.pulsar('Cerrar sesión');
      await pantalla.perderConexion(cierre());
      expect(pantalla.ruta).toBe('/historial');
      expect(pantalla.aviso()).toBe(FALLO);
    });
  });

  describe('ida al historial y regreso', () => {
    const PREGUNTA_DE_IDA = 'El pedido a medio armar se perderá. ¿Ir al historial?';
    const consulta = () => pantalla.http.expectOne(({ url }) => url === '/api/pedidos/historial');
    const sesionDe = (estacion: string) =>
      pantalla.responder(pantalla.solicitud('GET', '/api/sesion'), { estacion });
    /** La guarda comprueba la sesión y carga la pantalla. */
    const llegarAlHistorial = async (estacion: string) => {
      await sesionDe(estacion);
      await vi.waitFor(async () => {
        await pantalla.avanzar();
        expect(pantalla.ruta).toBe('/historial');
      });
      await pantalla.avanzar();
      consulta();
      // La pantalla anterior ya no consulta
      await pantalla.avanzar(8_000);
      pantalla.http.expectNone(({ url }) => url === '/api/pedidos');
    };
    const volverA = async (ruta: string, estacion: string) => {
      await pantalla.pulsar('Volver a pedidos');
      // Responden la guarda de la raíz y la de la pantalla
      await sesionDe(estacion);
      await sesionDe(estacion);
      await vi.waitFor(async () => {
        await pantalla.avanzar();
        expect(pantalla.ruta).toBe(ruta);
      });
      await pantalla.avanzar();
      pantalla.solicitudDeLista();
    };
    const abrirCaja = async () => {
      pantalla = await PantallaDePrueba.abrir('/caja');
      await pantalla.responder(pantalla.solicitud('GET', '/api/catalogo'), CATALOGO);
      await pantalla.responderLista([crearPedido(1)]);
    };

    it('cocina va al historial y vuelve a su pantalla', async () => {
      pantalla = await PantallaDePrueba.abrir('/cocina');
      await pantalla.responderLista([]);
      await pantalla.pulsar('Historial');
      await llegarAlHistorial('COCINA');
      await volverA('/cocina', 'COCINA');
    });

    it('caja va sin preguntar con el formulario vacío y vuelve a su pantalla', async () => {
      await abrirCaja();
      await pantalla.pulsar('Historial');
      expect(pantalla.texto()).not.toContain(PREGUNTA_DE_IDA);
      await llegarAlHistorial('CAJA');
      await volverA('/caja', 'CAJA');
      pantalla.solicitud('GET', '/api/catalogo');
    });

    it('con un pedido a medio armar pregunta, y al confirmar va sin cerrar la sesión', async () => {
      await abrirCaja();
      await agregarUnCroissant();
      await pantalla.pulsar('Historial');
      expect(pantalla.texto()).toContain(PREGUNTA_DE_IDA);
      expect(pantalla.ruta).toBe('/caja');
      await pantalla.pulsar('Sí, ir al historial');
      sinCierre();
      await llegarAlHistorial('CAJA');
    });

    it('al no confirmar conserva lo escrito y el paso', async () => {
      await abrirCaja();
      await irALosDatos();
      await pantalla.escribir('Cliente', 'Marta');
      await pantalla.pulsar('Historial');
      await pantalla.pulsar('No');
      expect(pantalla.ruta).toBe('/caja');
      expect(pantalla.texto()).not.toContain(PREGUNTA_DE_IDA);
      expect(pantalla.textos('.titulo-del-paso')).toEqual(['Datos del cliente']);
      expect(pantalla.control('Cliente').value).toBe('Marta');
      expect(pantalla.raiz.querySelectorAll('.linea')).toHaveLength(1);
    });

    it('no se puede ir mientras se registra un pago', async () => {
      await abrirCaja();
      await pantalla.pulsar('Cobrar');
      await pantalla.escribir('Valor recibido', '20000');
      await pantalla.pulsar('Confirmar pago');
      pantalla.solicitud('POST', '/api/pedidos/101/pagar');
      expect(pantalla.boton('Historial').disabled).toBe(true);
    });
  });

  describe('en caja', () => {
    beforeEach(async () => {
      pantalla = await PantallaDePrueba.abrir('/caja');
      await pantalla.responder(pantalla.solicitud('GET', '/api/catalogo'), CATALOGO);
      await pantalla.responderLista([crearPedido(1)]);
    });

    it('no se puede cerrar mientras se registra un pago', async () => {
      await pantalla.pulsar('Cobrar');
      await pantalla.escribir('Valor recibido', '20000');
      await pantalla.pulsar('Confirmar pago');
      const pago = pantalla.solicitud('POST', '/api/pedidos/101/pagar');
      expect(pantalla.boton('Cerrar sesión').disabled).toBe(true);
      await pantalla.pulsar('Cerrar sesión');
      sinCierre();

      await pantalla.responder(
        pago,
        crearPedido(1, {
          estado: 'PAGADO',
          pago: { valorRecibido: 20000, cambio: 7000, pagadoEn: '2026-12-17T15:01:00Z' },
        }),
      );
      await pantalla.avanzar(1_000);
      expect(pantalla.boton('Cerrar sesión').disabled).toBe(false);
    });

    describe('pregunta si hay un pedido a medio armar', () => {
      it('con una línea agregada', async () => {
        await agregarUnCroissant();
        await comprobarQuePregunta();
      });

      it('con un producto elegido y sin agregar', async () => {
        await pasos('Bebidas calientes', 'Latte');
        await comprobarQuePregunta();
      });

      it('con solo el nombre del cliente', async () => {
        await irALosDatos();
        await quitarLaLinea();
        await pantalla.escribir('Cliente', 'Marta');
        await comprobarQuePregunta();
      });

      it('con solo la modalidad', async () => {
        await irALosDatos();
        await quitarLaLinea();
        await pantalla.marcar('Para llevar');
        await comprobarQuePregunta();
      });

      it('aunque esté detrás del cobro de otro', async () => {
        await agregarUnCroissant();
        await pantalla.pulsar('Cobrar');
        await comprobarQuePregunta();
      });
    });

    it('al confirmar cierra la sesión', async () => {
      await agregarUnCroissant();
      await pantalla.pulsar('Cerrar sesión');
      await pantalla.pulsar('Sí, cerrar sesión');
      await confirmarElCierre();
    });

    it('al no confirmar conserva lo escrito y el paso', async () => {
      await irALosDatos();
      await pantalla.escribir('Cliente', 'Marta');
      await pantalla.marcar('Para llevar');
      await pantalla.pulsar('Cerrar sesión');
      await pantalla.pulsar('No');

      sinCierre();
      expect(pantalla.texto()).not.toContain(PREGUNTA);
      expect(pantalla.boton('Cerrar sesión').disabled).toBe(false);
      expect(pantalla.textos('.titulo-del-paso')).toEqual(['Datos del cliente']);
      expect(pantalla.control('Cliente').value).toBe('Marta');
      expect(pantalla.control('Para llevar').checked).toBe(true);
      expect(pantalla.raiz.querySelectorAll('.linea')).toHaveLength(1);
    });

    it('si el cierre confirmado falla conserva lo escrito y avisa', async () => {
      await agregarUnCroissant();
      await pantalla.pulsar('Cerrar sesión');
      await pantalla.pulsar('Sí, cerrar sesión');
      await pantalla.perderConexion(cierre());
      expect(pantalla.ruta).toBe('/caja');
      expect(pantalla.aviso()).toBe(FALLO);
      expect(pantalla.raiz.querySelectorAll('.linea')).toHaveLength(1);
    });

    it('la pregunta se retira si el pedido queda vacío, y no vuelve sola', async () => {
      await agregarUnCroissant();
      await pantalla.pulsar('Cerrar sesión');
      await quitarLaLinea();
      expect(pantalla.texto()).not.toContain(PREGUNTA);
      await agregarUnCroissant();
      expect(pantalla.texto()).not.toContain(PREGUNTA);
      expect(pantalla.botones('Cerrar sesión')).toHaveLength(1);
    });

    describe('cierra sin preguntar', () => {
      it('con el formulario vacío', () => comprobarQueCierraDirecto());

      it('con solo una categoría elegida', async () => {
        await pasos('Bebidas calientes');
        await comprobarQueCierraDirecto();
      });

      it('si se volvió a las categorías sin agregar la línea', async () => {
        await pasos('Bebidas calientes', 'Latte', 'Volver', 'Volver');
        await comprobarQueCierraDirecto();
      });

      it('con un nombre de solo espacios, después de quitar todo', async () => {
        await irALosDatos();
        await quitarLaLinea();
        await pantalla.escribir('Cliente', '   ');
        await comprobarQueCierraDirecto();
      });

      it('después de registrar el pedido', async () => {
        await irALosDatos();
        await pantalla.escribir('Cliente', 'Marta');
        await pantalla.marcar('Para llevar');
        await pantalla.pulsar('Registrar pedido');
        await pantalla.responder(pantalla.solicitud('POST', '/api/pedidos'), crearPedido(2));
        await pantalla.avanzar(1_000);
        await comprobarQueCierraDirecto();
      });

      it('con una edición sin guardar', async () => {
        await pantalla.pulsar('Editar');
        const edicion = pantalla.seccion('Editar pedido 1');
        await pantalla.avanzarPaso('Panadería', edicion);
        await pantalla.avanzarPaso('Croissant', edicion);
        await pantalla.avanzarPaso('Agregar al pedido', edicion);
        await comprobarQueCierraDirecto();
      });
    });
  });
});
