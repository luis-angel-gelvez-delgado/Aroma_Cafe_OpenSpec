import { PantallaDePrueba } from '../pedidos/pantalla-de-prueba';

describe('PaginaLogin', () => {
  let pantalla: PantallaDePrueba;

  const SIN_CONEXION = 'No hay conexión con el sistema. Inténtalo de nuevo.';
  const consulta = () => pantalla.solicitud('GET', '/api/sesion');
  const inicio = () => pantalla.solicitud('POST', '/api/sesion');
  const formulario = () => pantalla.raiz.querySelector('form')!;
  const errores = () => pantalla.textos('form [role="alert"] li');
  const clave = () => pantalla.control('Contraseña');
  const llenar = async (estacion = 'Caja') => {
    await pantalla.marcar(estacion);
    await pantalla.escribir('Contraseña', 'mi-clave-secreta');
  };
  /** Pulsa "Entrar" y responde la consulta que entrega el token. */
  const entrar = async () => {
    await pantalla.pulsar('Entrar');
    await pantalla.responder(consulta(), { estacion: null });
  };

  beforeEach(async () => {
    pantalla = await PantallaDePrueba.abrir('/login', null);
  });

  afterEach(() => pantalla.cerrar());

  it('ofrece las dos estaciones sin ninguna elegida y oculta la contraseña', () => {
    expect(pantalla.textos('label.opcion')).toEqual(['Caja', 'Cocina']);
    expect(pantalla.raiz.querySelectorAll(':checked')).toHaveLength(0);
    expect(clave().type).toBe('password');
    expect(errores()).toEqual([]);
  });

  it('indica qué falta sin enviar la solicitud', async () => {
    await pantalla.pulsar('Entrar');
    expect(errores()).toEqual(['Elige la estación.', 'Escribe la contraseña.']);

    await pantalla.marcar('Cocina');
    await pantalla.pulsar('Entrar');
    expect(errores()).toEqual(['Escribe la contraseña.']);
  });

  it('indica que falta la estación si solo se escribió la contraseña', async () => {
    await pantalla.escribir('Contraseña', 'mi-clave-secreta');
    await pantalla.pulsar('Entrar');
    expect(errores()).toEqual(['Elige la estación.']);
  });

  it('se envía con Enter, que usa el envío del formulario', async () => {
    await llenar('Cocina');
    expect(pantalla.boton('Entrar').type).toBe('submit');
    formulario().requestSubmit();
    await pantalla.responder(consulta(), { estacion: null });
    expect(inicio().request.serializeBody()).toBe('cuenta=COCINA&clave=mi-clave-secreta');
  });

  it('un doble clic envía una sola solicitud', async () => {
    await llenar();
    const boton = pantalla.boton('Entrar');
    boton.click();
    boton.click();
    formulario().requestSubmit();
    await pantalla.avanzar();
    expect(boton.disabled).toBe(true);
    await pantalla.responder(consulta(), { estacion: null });
    inicio();
  });

  it('con la contraseña incorrecta muestra el mensaje, la vacía y conserva la estación', async () => {
    await llenar();
    await entrar();
    await pantalla.rechazar(
      inicio(),
      401,
      'CREDENCIALES_INVALIDAS',
      'La contraseña no es correcta',
    );

    expect(pantalla.ruta).toBe('/login');
    expect(errores()).toEqual(['La contraseña no es correcta']);
    expect(pantalla.texto()).not.toContain('Tu sesión terminó');
    expect(clave().value).toBe('');
    expect(pantalla.control('Caja').checked).toBe(true);

    await pantalla.escribir('Contraseña', 'otra-clave');
    await entrar();
    expect(inicio().request.serializeBody()).toBe('cuenta=CAJA&clave=otra-clave');
  });

  it.each(['la consulta previa', 'el envío'])(
    'avisa si se pierde la conexión en %s y permite otro intento',
    async (momento) => {
      await llenar();
      await pantalla.pulsar('Entrar');
      if (momento === 'el envío') {
        await pantalla.responder(consulta(), { estacion: null });
        await pantalla.perderConexion(inicio());
      } else {
        await pantalla.perderConexion(consulta());
      }
      expect(errores()).toEqual([SIN_CONEXION]);
      expect(pantalla.boton('Entrar').disabled).toBe(false);
      await entrar();
      inicio();
    },
  );

  it('avisa a los 10 segundos sin respuesta', async () => {
    await llenar();
    await entrar();
    inicio();
    await pantalla.avanzar(9_999);
    expect(errores()).toEqual([]);
    await pantalla.avanzar(1);
    expect(errores()).toEqual([SIN_CONEXION]);
    expect(pantalla.boton('Entrar').disabled).toBe(false);
  });

  it.each([
    ['Caja', 'CAJA', '/caja'],
    ['Cocina', 'COCINA', '/cocina'],
  ])('%s entra a su pantalla', async (nombre, estacion, ruta) => {
    await llenar(nombre);
    await entrar();
    await pantalla.responder(inicio(), { estacion });
    await pantalla.responder(consulta(), { estacion });
    await vi.waitFor(async () => {
      await pantalla.avanzar();
      expect(pantalla.ruta).toBe(ruta);
    });
    await pantalla.avanzar();

    expect(pantalla.textos('h1')).toEqual([nombre]);
    pantalla.solicitudDeLista();
    if (ruta === '/caja') {
      pantalla.solicitud('GET', '/api/catalogo');
    }
  });
});
