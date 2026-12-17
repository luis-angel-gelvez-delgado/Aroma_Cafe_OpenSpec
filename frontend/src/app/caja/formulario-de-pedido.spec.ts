import { PantallaDePrueba } from '../pedidos/pantalla-de-prueba';
import { CATALOGO, CROISSANT, LATTE, crearPedido } from '../pedidos/pruebas';

describe('FormularioDePedido', () => {
  let pantalla: PantallaDePrueba;

  const nuevo = () => pantalla.seccion('Nuevo pedido');
  const edicion = () => pantalla.seccion('Editar pedido 1');
  const tarjeta = (numero: number) => pantalla.seccion(`Pedido ${numero}`);
  const registro = () => pantalla.solicitud('POST', '/api/pedidos');

  /** El paso a la vista, con su título y sus botones de opción. */
  const paso = (en = nuevo()) => en.querySelector<HTMLElement>('app-seleccion-de-producto')!;
  const titulo = (en = nuevo()) => pantalla.textos('.titulo-del-paso', en).join();
  const opciones = () => pantalla.textos('.cuadricula button', paso());
  const adicionales = () => pantalla.textos('label.opcion', paso());
  const TARJETAS = ['Bebidas calientes', 'Bebidas frías', 'Panadería'];
  const lineas = (en = nuevo()) =>
    [...en.querySelectorAll('.linea')].map((linea) => {
      const cantidad = linea.querySelector('input')!.value;
      return `${cantidad} × ${pantalla.textos('.descripcion', linea).join()}`;
    });
  const errores = (en = nuevo()) => pantalla.textos('.errores li', en);

  /** Pulsa esos botones, uno por paso. */
  const pasos = async (...nombres: string[]) => {
    for (const nombre of nombres) {
      await pantalla.avanzarPaso(nombre);
    }
  };
  const icono = (etiqueta: string, en: Element) =>
    en.querySelector<HTMLButtonElement>(`button[aria-label="${etiqueta}"]`)!;
  const pulsarIcono = async (etiqueta: string, en: Element) => {
    icono(etiqueta, en).click();
    await pantalla.avanzar();
  };
  /** Cantidad de la línea que se está armando. */
  const cantidad = () =>
    paso().querySelector<HTMLInputElement>('app-selector-de-cantidad input')!.value;
  const escribirCantidad = async (texto: string, en: Element) => {
    const entrada = en.querySelector<HTMLInputElement>('app-selector-de-cantidad input')!;
    entrada.value = texto;
    entrada.dispatchEvent(new Event('change'));
    await pantalla.avanzar();
    return entrada.value;
  };

  /** Agrega 2 Latte grandes con shot extra y 1 Croissant. */
  const agregarProductos = async () => {
    await pasos('Bebidas calientes', 'Latte', 'Grande');
    await pantalla.marcar('Shot extra');
    await pulsarIcono('Agregar uno', paso());
    await pasos('Agregar al pedido', 'Panadería', 'Croissant', 'Agregar al pedido');
  };
  const llenar = async () => {
    await agregarProductos();
    await pasos('Continuar');
    await pantalla.escribir('Cliente', '  Marta ');
    await pantalla.marcar('Para llevar');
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
    expect(opciones()).toEqual(TARJETAS);
  });

  describe('armado de una línea', () => {
    beforeEach(async () => {
      const MOCACCINO = { ...CATALOGO[0], id: 5, nombre: 'Mocaccino' };
      await pantalla.responder(pantalla.solicitud('GET', '/api/catalogo'), [
        ...CATALOGO,
        MOCACCINO,
      ]);
      await pantalla.responderLista([]);
    });

    it('empieza con las tres categorías, sin botón para volver', () => {
      expect(titulo()).toBe('Elige una categoría');
      expect(opciones()).toEqual(TARJETAS);
      expect(pantalla.botones('Volver')).toEqual([]);
    });

    it.each([
      ['Bebidas calientes', ['Latte $7.000', 'Mocaccino $7.000']],
      ['Bebidas frías', ['Té Helado $7.000']],
      ['Panadería', ['Croissant $5.000']],
    ])('en %s muestra solo sus productos, con su precio base', async (categoria, productos) => {
      await pasos(categoria);
      expect(titulo()).toBe(categoria);
      expect(opciones()).toEqual(productos);
    });

    it('ofrece las opciones de una bebida caliente, sin ninguna elegida', async () => {
      await pasos('Bebidas calientes', 'Latte');
      expect(titulo()).toBe('Latte: elige el tamaño');
      expect(opciones()).toEqual(['Pequeño Sin recargo', 'Mediano + $1.500', 'Grande + $3.000']);
      expect(paso().querySelectorAll('[aria-pressed="true"]')).toHaveLength(0);
      expect(adicionales()).toEqual([]);

      await pasos('Grande');
      expect(titulo()).toBe('Latte Grande');
      expect(opciones()).toEqual([]);
      expect(adicionales()).toEqual([
        'Deslactosada + $1.000',
        'Shot extra + $2.000',
        'Sin azúcar Sin recargo',
      ]);
      expect(paso().querySelectorAll(':checked')).toHaveLength(0);
      expect(cantidad()).toBe('1');
    });

    it('ofrece las opciones de una bebida fría', async () => {
      await pasos('Bebidas frías', 'Té Helado');
      expect(opciones()).toEqual(['Mediano Sin recargo', 'Grande + $1.500']);
      await pasos('Mediano');
      expect(adicionales()).toEqual(['Deslactosada + $1.000', 'Shot extra + $2.000']);
    });

    it('en panadería pasa directo a la cantidad', async () => {
      await pasos('Panadería', 'Croissant');
      expect(titulo()).toBe('Croissant');
      expect(opciones()).toEqual([]);
      expect(adicionales()).toEqual([]);
      expect(cantidad()).toBe('1');
    });

    it('al confirmar agrega la línea al resumen y vuelve a las categorías', async () => {
      await agregarProductos();
      expect(lineas()).toEqual(['2 × 1. Latte Grande, Shot extra', '1 × 2. Croissant']);
      expect(opciones()).toEqual(TARJETAS);
    });

    it('lleva el foco al título de cada paso', async () => {
      const recorrido = [
        ['Bebidas calientes', 'Bebidas calientes'],
        ['Latte', 'Latte: elige el tamaño'],
        ['Grande', 'Latte Grande'],
        ['Volver', 'Latte: elige el tamaño'],
        ['Grande', 'Latte Grande'],
        ['Agregar al pedido', 'Elige una categoría'],
        ['Continuar', 'Datos del cliente'],
      ];
      for (const [boton, esperado] of recorrido) {
        await pasos(boton);
        expect(document.activeElement?.textContent).toBe(esperado);
      }
    });

    it('un doble toque avanza un solo paso', async () => {
      /** Toca el botón y, dentro de la pausa, lo que haya quedado en el primer lugar. */
      const tocarDosVeces = async (nombre: string) => {
        await pantalla.pulsar(nombre);
        await pantalla.avanzar(390);
        paso().querySelector<HTMLElement>('.cuadricula button, label.opcion')!.click();
        await pantalla.avanzar(10);
      };
      await tocarDosVeces('Bebidas calientes');
      expect(titulo()).toBe('Bebidas calientes');
      await tocarDosVeces('Latte $7.000');
      expect(titulo()).toBe('Latte: elige el tamaño');
      await tocarDosVeces('Grande + $3.000');
      expect(titulo()).toBe('Latte Grande');
      expect(paso().querySelectorAll(':checked')).toHaveLength(0);
      await tocarDosVeces('Agregar al pedido');
      expect(opciones()).toEqual(TARJETAS);
      expect(lineas()).toEqual(['1 × 1. Latte Grande']);
    });

    it('dos clics inmediatos en "Agregar al pedido" agregan una sola línea', async () => {
      await pasos('Panadería', 'Croissant');
      const agregar = pantalla.boton('Agregar al pedido');
      agregar.click();
      agregar.click();
      await pantalla.avanzar();
      expect(lineas()).toEqual(['1 × 1. Croissant']);
    });

    it('al volver a los tamaños marca el elegido y conserva lo demás', async () => {
      await pasos('Bebidas calientes', 'Latte', 'Grande');
      await pantalla.marcar('Shot extra');
      await escribirCantidad('3', paso());
      await pasos('Volver');
      expect(pantalla.textos('[aria-pressed="true"]', paso())).toEqual(['Grande + $3.000']);
      await pasos('Pequeño', 'Agregar al pedido');
      expect(lineas()).toEqual(['3 × 1. Latte Pequeño, Shot extra']);
    });

    it('vuelve paso a paso hasta las categorías sin cambiar las líneas', async () => {
      await agregarProductos();
      const antes = lineas();
      await pasos('Bebidas calientes', 'Latte', 'Grande', 'Volver', 'Volver');
      expect(titulo()).toBe('Bebidas calientes');
      await pasos('Volver');
      expect(opciones()).toEqual(TARJETAS);
      await pasos('Panadería', 'Croissant', 'Volver');
      expect(titulo()).toBe('Panadería');
      expect(lineas()).toEqual(antes);
    });

    it('al elegir otro producto descarta las opciones del anterior', async () => {
      await pasos('Bebidas calientes', 'Latte', 'Grande');
      await pantalla.marcar('Shot extra');
      await escribirCantidad('3', paso());
      await pasos('Volver', 'Volver', 'Mocaccino');
      expect(paso().querySelectorAll('[aria-pressed="true"]')).toHaveLength(0);
      await pasos('Grande');
      expect(paso().querySelectorAll(':checked')).toHaveLength(0);
      expect(cantidad()).toBe('1');
    });

    it('al volver a empezar por la categoría no queda nada elegido', async () => {
      await pasos('Bebidas calientes', 'Latte', 'Grande', 'Volver', 'Volver', 'Volver');
      await pasos('Bebidas calientes', 'Latte');
      expect(paso().querySelectorAll('[aria-pressed="true"]')).toHaveLength(0);
    });
  });

  describe('resumen', () => {
    beforeEach(async () => {
      await pantalla.responder(pantalla.solicitud('GET', '/api/catalogo'), CATALOGO);
      await pantalla.responderLista([]);
    });

    it('indica que aún no hay productos', () => {
      expect(pantalla.texto(nuevo())).toContain('Aún no hay productos.');
    });

    it('se ve en todos los pasos', async () => {
      await agregarProductos();
      for (const nombre of ['Bebidas calientes', 'Latte', 'Grande', 'Agregar', 'Continuar']) {
        await pasos(nombre);
        expect(lineas().slice(0, 2)).toEqual([
          '2 × 1. Latte Grande, Shot extra',
          '1 × 2. Croissant',
        ]);
      }
    });

    it('separa en dos líneas el mismo producto con opciones distintas', async () => {
      for (const tamano of ['Pequeño', 'Grande']) {
        await pasos('Bebidas calientes', 'Latte', tamano, 'Agregar al pedido');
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
      await pasos('Panadería', 'Croissant');
      await comprobarLimites(paso);
      await pasos('Agregar al pedido');
      await comprobarLimites(() => nuevo().querySelector('.linea')!);
    });

    it('quita una línea sin cambiar las demás ni la que se está armando', async () => {
      await agregarProductos();
      await pasos('Bebidas frías', 'Té Helado', 'Mediano', 'Agregar al pedido');
      await pasos('Bebidas calientes', 'Latte', 'Pequeño');
      await pantalla.marcar('Deslactosada');
      await pulsarIcono('Quitar la línea 2', nuevo());
      expect(lineas()).toEqual(['2 × 1. Latte Grande, Shot extra', '1 × 2. Té Helado Mediano']);
      expect(titulo()).toBe('Latte Pequeño');
      expect(pantalla.control('Deslactosada').checked).toBe(true);
    });
  });

  describe('registro', () => {
    beforeEach(async () => {
      await pantalla.responder(pantalla.solicitud('GET', '/api/catalogo'), CATALOGO);
      await pantalla.responderLista([]);
    });

    it('no permite continuar sin líneas', async () => {
      expect(pantalla.boton('Continuar').disabled).toBe(true);
      await agregarProductos();
      expect(pantalla.boton('Continuar').disabled).toBe(false);
    });

    it('al volver para agregar otro producto conserva el cliente y la modalidad', async () => {
      await llenar();
      await pasos('Volver');
      expect(opciones()).toEqual(TARJETAS);
      await pasos('Panadería', 'Croissant', 'Agregar al pedido', 'Continuar');
      expect(pantalla.control('Cliente').value).toBe('  Marta ');
      expect(pantalla.control('Para llevar').checked).toBe(true);
      expect(lineas()).toHaveLength(3);
    });

    it('un doble toque en "Continuar" no registra el pedido', async () => {
      await llenar();
      await pasos('Volver');
      await pantalla.pulsar('Continuar');
      await pantalla.pulsar('Registrar pedido');
      pantalla.http.expectNone('/api/pedidos');
      await pantalla.avanzar(400);
      await pantalla.pulsar('Registrar pedido');
      registro();
    });

    it('pide el cliente y la modalidad al final, sin preseleccionar la modalidad', async () => {
      expect(pantalla.textos('label', nuevo())).toEqual([]);
      await agregarProductos();
      await pasos('Continuar');
      expect(pantalla.control('Para llevar').checked).toBe(false);
      expect(pantalla.control('Consumir en el local').checked).toBe(false);
    });

    it('envía los datos, vacía el formulario y abre el cobro', async () => {
      await llenar();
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

      await pantalla.avanzar(1_000);
      await pantalla.pulsar('Salir sin cobrar');
      expect(lineas()).toEqual([]);
      expect(opciones()).toEqual(TARJETAS);
      await pasos('Panadería', 'Croissant', 'Agregar al pedido', 'Continuar');
      expect(pantalla.control('Cliente').value).toBe('');
      expect(nuevo().querySelectorAll(':checked')).toHaveLength(0);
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
      await pasos('Panadería', 'Croissant', 'Agregar al pedido', 'Continuar');
      await pulsarIcono('Quitar la línea 1', nuevo());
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
      await pasos('Continuar');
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
      await pasos('Panadería', 'Croissant', 'Agregar al pedido', 'Continuar');
      await pantalla.escribir('Cliente', 'A medias');
      await pantalla.marcar('Consumir en el local');
      await pasos('Volver', 'Bebidas calientes', 'Latte', 'Grande');
      await pantalla.marcar('Shot extra');
      await pantalla.pulsar('Editar', tarjeta(1));
    });

    it('se abre en las categorías con los datos del pedido, y recibe el foco', async () => {
      expect(document.activeElement?.textContent).toBe('Editar pedido 1');
      expect(titulo(edicion())).toBe('Elige una categoría');
      expect(lineas(edicion())).toEqual(['2 × 1. Latte Grande, Shot extra', '1 × 2. Croissant']);
      await pasos('Continuar');
      expect(pantalla.control('Cliente').value).toBe('Marta');
      expect(pantalla.control('Para llevar').checked).toBe(true);
    });

    it('guarda los cambios, se cierra y la lista muestra los datos nuevos', async () => {
      await pasos('Continuar');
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
      await pasos('Continuar');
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
      await pasos('Continuar');
      await pantalla.escribir('Cliente', 'Otra');
      await pantalla.pulsar('Salir sin guardar');
      expect(pantalla.texto(tarjeta(1))).toContain('Marta');
      expect(lineas()).toEqual(['1 × 1. Croissant']);
      expect(titulo()).toBe('Latte Grande');
      expect(pantalla.control('Shot extra').checked).toBe(true);
      await pasos('Agregar al pedido', 'Continuar');
      expect(pantalla.control('Cliente').value).toBe('A medias');
      expect(pantalla.control('Consumir en el local').checked).toBe(true);
    });

    it('una actualización automática no cambia lo que se edita', async () => {
      await pasos('Continuar');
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
      expect(titulo(edicion())).toBe('Elige una categoría');
      expect(lineas(edicion())).toEqual(['1 × 1. Croissant']);
      expect(pantalla.aviso()).toBe(
        'El pedido 1 cambió. Su estado actual es "En espera". ' +
          'El formulario muestra sus datos actuales: repite la edición.',
      );
      await pantalla.avanzar(1_000);
      await pasos('Continuar');
      expect(pantalla.control('Cliente').value).toBe('Ana');
      await pantalla.pulsar('Guardar cambios');
      expect(envio().request.body.version).toBe(5);
    });

    it('tras un conflicto, si ya no está en espera, se cierra y avisa', async () => {
      await guardarConConflicto({ ...original, estado: 'PAGADO', version: 3 });
      comprobarCerrada();
      expect(pantalla.aviso()).toBe('El pedido 1 cambió. Su estado actual es "Pagado".');
      expect(titulo()).toBe('Latte Grande');
      expect(lineas()).toEqual(['1 × 1. Croissant']);
    });

    it('sin respuesta conserva lo escrito si el pedido no cambió', async () => {
      await pasos('Continuar');
      await pantalla.escribir('Cliente', 'Marta Ruiz');
      await pantalla.pulsar('Guardar cambios');
      await pantalla.perderConexion(envio());
      await pantalla.responder(recarga(), original);
      expect(pantalla.control('Cliente').value).toBe('Marta Ruiz');
      expect(pantalla.aviso()).toContain('No se pudo confirmar la acción.');
    });
  });
});
