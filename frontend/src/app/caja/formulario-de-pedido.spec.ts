import { PantallaDePrueba } from '../pedidos/pantalla-de-prueba';
import { CATALOGO, CROISSANT, LATTE, crearPedido } from '../pedidos/pruebas';

describe('FormularioDePedido', () => {
  let pantalla: PantallaDePrueba;

  const nuevo = () => pantalla.seccion('Nuevo pedido');
  const edicion = () => pantalla.seccion('Editar pedido 1');
  const tarjeta = (numero: number) => pantalla.seccion(`Pedido ${numero}`);
  const registro = () => pantalla.solicitud('POST', '/api/pedidos');

  /** Panel con las opciones del producto elegido. */
  const panel = () => nuevo().querySelector('.opciones')!;
  const opciones = () => pantalla.textos('label.opcion', panel());
  const lineas = (en = nuevo()) =>
    [...en.querySelectorAll('.linea')].map((linea) => {
      const cantidad = linea.querySelector('input')!.value;
      return `${cantidad} × ${pantalla.textos('.descripcion', linea).join()}`;
    });
  const errores = (en = nuevo()) => pantalla.textos('.errores li', en);

  const producto = async (nombre: string) => {
    [...nuevo().querySelectorAll<HTMLButtonElement>('.producto')]
      .find((boton) => boton.textContent!.includes(nombre))!
      .click();
    await pantalla.avanzar();
  };
  const icono = (etiqueta: string, en: Element) =>
    en.querySelector<HTMLButtonElement>(`button[aria-label="${etiqueta}"]`)!;
  const pulsarIcono = async (etiqueta: string, en: Element) => {
    icono(etiqueta, en).click();
    await pantalla.avanzar();
  };
  const escribirCantidad = async (texto: string, en: Element) => {
    const entrada = en.querySelector<HTMLInputElement>('app-selector-de-cantidad input')!;
    entrada.value = texto;
    entrada.dispatchEvent(new Event('change'));
    await pantalla.avanzar();
    return entrada.value;
  };

  /** Agrega 2 Latte grandes con shot extra y 1 Croissant. */
  const agregarProductos = async () => {
    await producto('Latte');
    await pantalla.marcar('Grande');
    await pantalla.marcar('Shot extra');
    await pulsarIcono('Agregar uno', panel());
    await pantalla.pulsar('Agregar al pedido');
    await producto('Croissant');
    await pantalla.pulsar('Agregar al pedido');
  };
  const llenar = async () => {
    await pantalla.escribir('Cliente', '  Marta ');
    await pantalla.marcar('Para llevar');
    await agregarProductos();
  };
  const comprobarQueSigueLleno = () => {
    expect(pantalla.control('Cliente').value).toBe('  Marta ');
    expect(pantalla.control('Para llevar').checked).toBe(true);
    expect(lineas()).toEqual(['2 × 1. Latte Grande, Shot extra', '1 × 2. Croissant']);
  };

  beforeEach(async () => {
    pantalla = await PantallaDePrueba.abrir('/caja');
  });

  afterEach(() => pantalla.cerrar());

  it('si falla el catálogo avisa, permite reintentar y las listas siguen funcionando', async () => {
    await pantalla.perderConexion(pantalla.solicitud('GET', '/api/catalogo'));
    await pantalla.responderLista([crearPedido(1)]);
    expect(pantalla.texto(nuevo())).toContain('No se pudo cargar el catálogo.');
    expect(pantalla.boton('Cobrar', tarjeta(1)).disabled).toBe(false);

    await pantalla.pulsar('Reintentar');
    await pantalla.responder(pantalla.solicitud('GET', '/api/catalogo'), CATALOGO);
    expect(pantalla.texto(nuevo())).not.toContain('No se pudo cargar');
    expect(nuevo().querySelectorAll('.producto')).toHaveLength(3);
  });

  describe('selección de producto', () => {
    beforeEach(async () => {
      await pantalla.responder(pantalla.solicitud('GET', '/api/catalogo'), CATALOGO);
      await pantalla.responderLista([]);
    });

    it('agrupa los productos por categoría, con su precio base', () => {
      expect(pantalla.textos('app-seleccion-de-producto > [role="group"]')).toEqual([
        'Bebidas calientes Latte $7.000',
        'Bebidas frías Té Helado $7.000',
        'Panadería Croissant $5.000',
      ]);
    });

    it('ofrece las opciones de una bebida caliente, sin ninguna elegida', async () => {
      await producto('Latte');
      expect(opciones()).toEqual([
        'Pequeño Sin recargo',
        'Mediano + $1.500',
        'Grande + $3.000',
        'Deslactosada + $1.000',
        'Shot extra + $2.000',
        'Sin azúcar Sin recargo',
      ]);
      expect(panel().querySelectorAll(':checked')).toHaveLength(0);
    });

    it('ofrece las opciones de una bebida fría', async () => {
      await producto('Té Helado');
      expect(opciones()).toEqual([
        'Mediano Sin recargo',
        'Grande + $1.500',
        'Deslactosada + $1.000',
        'Shot extra + $2.000',
      ]);
    });

    it('no ofrece opciones en panadería', async () => {
      await producto('Croissant');
      expect(opciones()).toEqual([]);
      expect(pantalla.boton('Agregar al pedido').disabled).toBe(false);
    });

    it('no permite agregar una bebida sin tamaño', async () => {
      await producto('Latte');
      expect(pantalla.boton('Agregar al pedido').disabled).toBe(true);
      await pantalla.marcar('Pequeño');
      expect(pantalla.boton('Agregar al pedido').disabled).toBe(false);
    });

    it('al cambiar de producto descarta las opciones del anterior', async () => {
      await producto('Latte');
      await pantalla.marcar('Grande');
      await pantalla.marcar('Shot extra');
      await producto('Té Helado');
      expect(panel().querySelectorAll(':checked')).toHaveLength(0);
      expect(pantalla.boton('Agregar al pedido').disabled).toBe(true);
    });

    it('agrega las líneas en orden y queda lista para elegir otro producto', async () => {
      await agregarProductos();
      expect(lineas()).toEqual(['2 × 1. Latte Grande, Shot extra', '1 × 2. Croissant']);
      expect(panel()).toBeNull();
    });

    it('separa en dos líneas el mismo producto con opciones distintas', async () => {
      for (const tamano of ['Pequeño', 'Grande']) {
        await producto('Latte');
        await pantalla.marcar(tamano);
        await pantalla.pulsar('Agregar al pedido');
      }
      expect(lineas()).toEqual(['1 × 1. Latte Pequeño', '1 × 2. Latte Grande']);
    });

    it('limita la cantidad de 1 a 99, también en las líneas agregadas', async () => {
      const comprobarLimites = async (en: () => Element) => {
        expect(icono('Quitar uno', en()).disabled).toBe(true);
        expect(await escribirCantidad('99', en())).toBe('99');
        expect(icono('Agregar uno', en()).disabled).toBe(true);
        expect(icono('Quitar uno', en()).disabled).toBe(false);
        expect(await escribirCantidad('150', en())).toBe('99');
        expect(await escribirCantidad('dos', en())).toBe('99');
        expect(await escribirCantidad('0', en())).toBe('1');
      };
      await producto('Croissant');
      await comprobarLimites(panel);
      await pantalla.pulsar('Agregar al pedido');
      await comprobarLimites(() => nuevo().querySelector('.linea')!);
    });

    it('quita una línea y conserva el orden de las demás', async () => {
      await agregarProductos();
      await producto('Té Helado');
      await pantalla.marcar('Mediano');
      await pantalla.pulsar('Agregar al pedido');
      await pulsarIcono('Quitar la línea 2', nuevo());
      expect(lineas()).toEqual(['2 × 1. Latte Grande, Shot extra', '1 × 2. Té Helado Mediano']);
    });
  });

  describe('registro', () => {
    beforeEach(async () => {
      await pantalla.responder(pantalla.solicitud('GET', '/api/catalogo'), CATALOGO);
      await pantalla.responderLista([]);
    });

    it('no preselecciona la modalidad', () => {
      expect(pantalla.control('Para llevar').checked).toBe(false);
      expect(pantalla.control('Consumir en el local').checked).toBe(false);
    });

    it('envía los datos, vacía el formulario y abre el cobro', async () => {
      await llenar();
      await producto('Latte');
      await pantalla.pulsar('Registrar pedido');
      const solicitud = registro();
      expect(solicitud.request.body).toEqual({
        cliente: 'Marta',
        modalidad: 'PARA_LLEVAR',
        lineas: [
          { productoId: 4, tamano: 'GRANDE', adicionales: ['SHOT_EXTRA'], cantidad: 2 },
          { productoId: 8, tamano: null, adicionales: [], cantidad: 1 },
        ],
      });
      await pantalla.responder(solicitud, crearPedido(1, { total: 29000 }));
      expect(pantalla.texto(pantalla.seccion('Cobrar pedido 1'))).toContain('Total: $29.000');
      expect(pantalla.textos('h3', pantalla.seccion('En espera'))).toEqual(['Pedido 1']);

      await pantalla.pulsar('Salir sin cobrar');
      expect(pantalla.control('Cliente').value).toBe('');
      expect(nuevo().querySelectorAll(':checked')).toHaveLength(0);
      expect(lineas()).toEqual([]);
      expect(panel()).toBeNull();
      expect(errores()).toEqual([]);
    });

    it('un doble clic envía una sola solicitud', async () => {
      await llenar();
      const registrar = pantalla.boton('Registrar pedido');
      registrar.click();
      registrar.click();
      await pantalla.avanzar();
      await pantalla.responder(registro(), crearPedido(1));
    });

    it('indica todo lo que falta sin enviar nada', async () => {
      await pantalla.pulsar('Registrar pedido');
      expect(errores()).toEqual([
        'Falta el nombre del cliente.',
        'Falta elegir la modalidad.',
        'Agrega al menos un producto.',
      ]);
    });

    it('no admite un nombre de solo espacios', async () => {
      await llenar();
      await pantalla.escribir('Cliente', '   ');
      await pantalla.pulsar('Registrar pedido');
      expect(errores()).toEqual(['Falta el nombre del cliente.']);
    });

    it('limita el nombre a 100 caracteres', async () => {
      await llenar();
      await pantalla.escribir('Cliente', 'ñ'.repeat(101));
      await pantalla.pulsar('Registrar pedido');
      expect(errores()).toEqual(['El nombre del cliente no puede tener más de 100 caracteres.']);
      await pantalla.escribir('Cliente', 'ñ'.repeat(100));
      expect(errores()).toEqual([]);
      await pantalla.pulsar('Registrar pedido');
      registro();
    });

    it('tras un 400 muestra el mensaje de la API y conserva lo escrito', async () => {
      await llenar();
      await pantalla.pulsar('Registrar pedido');
      await pantalla.rechazar(registro(), 400, 'DATOS_INVALIDOS', 'Línea 2: no existe');
      expect(pantalla.aviso()).toBe('Línea 2: no existe');
      comprobarQueSigueLleno();
      await pantalla.pulsar('Registrar pedido');
      registro();
    });

    it('sin respuesta conserva lo escrito, actualiza la lista y pide revisarla', async () => {
      await llenar();
      await pantalla.pulsar('Registrar pedido');
      await pantalla.perderConexion(registro());
      await pantalla.responderLista([crearPedido(1, { cliente: 'Marta' })]);
      expect(pantalla.aviso()).toContain('Revisa los pedidos en espera');
      expect(pantalla.textos('h3', pantalla.seccion('En espera'))).toEqual(['Pedido 1']);
      comprobarQueSigueLleno();
    });
  });

  describe('edición', () => {
    const original = crearPedido(1, { cliente: 'Marta', lineas: [LATTE, CROISSANT], version: 2 });
    const envio = () => pantalla.solicitud('PUT', '/api/pedidos/101');
    const recarga = () => pantalla.solicitud('GET', '/api/pedidos/101');
    const guardarConConflicto = async (actual: object) => {
      await pantalla.escribir('Cliente', 'Marta Ruiz');
      await pantalla.pulsar('Guardar cambios');
      await pantalla.rechazar(envio(), 409, 'PEDIDO_MODIFICADO', 'Cambió');
      await pantalla.responder(recarga(), actual);
    };
    const comprobarCerrada = () => expect(() => edicion()).toThrow();

    /** Deja un pedido nuevo a medio escribir y abre la edición de otro. */
    beforeEach(async () => {
      await pantalla.responder(pantalla.solicitud('GET', '/api/catalogo'), CATALOGO);
      await pantalla.responderLista([original, crearPedido(2)]);
      await pantalla.escribir('Cliente', 'A medias');
      await pantalla.marcar('Consumir en el local');
      await producto('Croissant');
      await pantalla.pulsar('Agregar al pedido');
      await producto('Latte');
      await pantalla.marcar('Grande');
      await pantalla.pulsar('Editar', tarjeta(1));
    });

    it('muestra los datos del pedido y recibe el foco', () => {
      expect(pantalla.control('Cliente').value).toBe('Marta');
      expect(pantalla.control('Para llevar').checked).toBe(true);
      expect(lineas(edicion())).toEqual(['2 × 1. Latte Grande, Shot extra', '1 × 2. Croissant']);
      expect(document.activeElement?.textContent).toBe('Editar pedido 1');
    });

    it('guarda los cambios, se cierra y la lista muestra los datos nuevos', async () => {
      await pantalla.escribir('Cliente', 'Marta Ruiz');
      await pantalla.marcar('Consumir en el local');
      await pulsarIcono('Quitar la línea 1', edicion());
      await escribirCantidad('3', edicion().querySelector('.linea')!);
      await pantalla.pulsar('Guardar cambios');
      const solicitud = envio();
      expect(solicitud.request.body).toEqual({
        version: 2,
        cliente: 'Marta Ruiz',
        modalidad: 'CONSUMO_EN_LOCAL',
        lineas: [{ productoId: 8, tamano: null, adicionales: [], cantidad: 3 }],
      });
      await pantalla.responder(
        solicitud,
        crearPedido(1, { cliente: 'Marta Ruiz', total: 15000, version: 3 }),
      );
      comprobarCerrada();
      expect(pantalla.texto(tarjeta(1))).toContain('Marta Ruiz');
      expect(pantalla.texto(tarjeta(1))).toContain('Total: $15.000');
    });

    it('aplica las mismas reglas del registro', async () => {
      await pantalla.escribir('Cliente', ' ');
      await pulsarIcono('Quitar la línea 1', edicion());
      await pulsarIcono('Quitar la línea 1', edicion());
      await pantalla.pulsar('Guardar cambios');
      expect(errores(edicion())).toEqual([
        'Falta el nombre del cliente.',
        'Agrega al menos un producto.',
      ]);
    });

    it('al salir sin guardar se conservan el pedido y el registro a medio escribir', async () => {
      await pantalla.escribir('Cliente', 'Otra');
      await pantalla.pulsar('Salir sin guardar');
      expect(pantalla.texto(tarjeta(1))).toContain('Marta');
      expect(pantalla.control('Cliente').value).toBe('A medias');
      expect(pantalla.control('Consumir en el local').checked).toBe(true);
      expect(lineas()).toEqual(['1 × 1. Croissant']);
      expect(pantalla.control('Grande').checked).toBe(true);
    });

    it('una actualización automática no cambia lo que se edita', async () => {
      await pantalla.escribir('Cliente', 'Marta Ruiz');
      await pantalla.actualizar([{ ...original, cliente: 'Otra', lineas: [], version: 3 }]);
      expect(pantalla.control('Cliente').value).toBe('Marta Ruiz');
      expect(lineas(edicion())).toHaveLength(2);
      await pantalla.pulsar('Guardar cambios');
      expect(envio().request.body.version).toBe(2);
    });

    it('desactiva las acciones de la lista de espera hasta cerrarse', async () => {
      const desactivados = () =>
        ['Cobrar', 'Editar', 'Cancelar'].flatMap((nombre) =>
          pantalla.botones(nombre).map(({ disabled }) => disabled),
        );
      expect(desactivados()).toEqual(Array(6).fill(true));
      await pantalla.pulsar('Salir sin guardar');
      expect(desactivados()).toEqual(Array(6).fill(false));
    });

    it('tras un conflicto, si sigue en espera, muestra los datos actuales', async () => {
      await guardarConConflicto({ ...original, cliente: 'Ana', lineas: [CROISSANT], version: 5 });
      expect(pantalla.control('Cliente').value).toBe('Ana');
      expect(lineas(edicion())).toEqual(['1 × 1. Croissant']);
      expect(pantalla.aviso()).toBe(
        'El pedido 1 cambió. Su estado actual es "En espera". ' +
          'El formulario muestra sus datos actuales: repite la edición.',
      );
      await pantalla.avanzar(1_000);
      await pantalla.pulsar('Guardar cambios');
      expect(envio().request.body.version).toBe(5);
    });

    it('tras un conflicto, si ya no está en espera, se cierra y avisa', async () => {
      await guardarConConflicto({ ...original, estado: 'PAGADO', version: 3 });
      comprobarCerrada();
      expect(pantalla.aviso()).toBe('El pedido 1 cambió. Su estado actual es "Pagado".');
      expect(pantalla.control('Cliente').value).toBe('A medias');
    });

    it('sin respuesta conserva lo escrito si el pedido no cambió', async () => {
      await pantalla.escribir('Cliente', 'Marta Ruiz');
      await pantalla.pulsar('Guardar cambios');
      await pantalla.perderConexion(envio());
      await pantalla.responder(recarga(), original);
      expect(pantalla.control('Cliente').value).toBe('Marta Ruiz');
      expect(pantalla.aviso()).toContain('No se pudo confirmar la acción.');
    });
  });
});
