import { TestRequest } from '@angular/common/http/testing';
import { PantallaDePrueba } from '../pedidos/pantalla-de-prueba';
import { CATALOGO, crearPedido } from '../pedidos/pruebas';
import { Estacion } from './sesion';

// `pantalla.cerrar()` comprueba que no queden solicitudes: donde no se espera una lista, no se consultó.
describe('Rutas y sesión', () => {
  let pantalla: PantallaDePrueba;

  const SIN_CONEXION = 'No hay conexión con el sistema. Inténtalo de nuevo.';
  const SESION_TERMINADA =
    'Tu sesión terminó porque venció o porque se inició en otro equipo. Inicia sesión de nuevo.';
  const avisoDeLogin = () => pantalla.textos('main > [role="alert"] p').join();
  const sinSesion = (solicitud: TestRequest) =>
    pantalla.rechazar(solicitud, 401, 'SESION_REQUERIDA', 'Inicia sesión para continuar');
  const con = (estacion: Estacion | null) => (solicitud: TestRequest) =>
    solicitud.flush({ estacion });
  const perdida = (solicitud: TestRequest) => solicitud.error(new ProgressEvent('error'));

  afterEach(() => pantalla.cerrar());

  describe('al abrir una ruta', () => {
    it.each(['/', '/caja', '/cocina', '/historial', '/login'])(
      '%s sin sesión muestra /login',
      async (ruta) => {
        pantalla = await PantallaDePrueba.abrir(ruta, null);
        expect(pantalla.ruta).toBe('/login');
        expect(pantalla.boton('Entrar')).toBeTruthy();
        expect(avisoDeLogin()).toBe('');
      },
    );

    it.each(['/', '/login', '/caja', '/cocina'])(
      '%s con sesión de cocina abre /cocina',
      async (ruta) => {
        pantalla = await PantallaDePrueba.abrir(ruta, 'COCINA');
        expect(pantalla.ruta).toBe('/cocina');
        expect(pantalla.textos('h1')).toEqual(['Cocina']);
        expect(pantalla.estadosConsultados(pantalla.solicitudDeLista())).toContain('PAGADO');
      },
    );

    it.each(['/', '/login', '/caja', '/cocina'])(
      '%s con sesión de caja abre /caja',
      async (ruta) => {
        pantalla = await PantallaDePrueba.abrir(ruta, 'CAJA');
        expect(pantalla.ruta).toBe('/caja');
        expect(pantalla.textos('h1')).toEqual(['Caja']);
        expect(pantalla.estadosConsultados(pantalla.solicitudDeLista())).toContain('EN_ESPERA');
        pantalla.solicitud('GET', '/api/catalogo');
      },
    );

    it.each(['/', '/caja', '/cocina', '/historial', '/login'])(
      '%s muestra /login con el aviso si no se puede comprobar la sesión',
      async (ruta) => {
        pantalla = await PantallaDePrueba.abrir('/estado');
        pantalla.solicitud('GET', '/api/health');
        const consultas = vi.fn(perdida);
        await pantalla.navegar(ruta, consultas);
        expect(pantalla.ruta).toBe('/login');
        expect(avisoDeLogin()).toBe(SIN_CONEXION);
        expect(consultas).toHaveBeenCalledOnce();
      },
    );

    it('el aviso de conexión no impide volver a la pantalla ni sigue pendiente después', async () => {
      pantalla = await PantallaDePrueba.abrir('/estado');
      pantalla.solicitud('GET', '/api/health');
      await pantalla.navegar('/cocina', perdida);
      await pantalla.navegar('/cocina', con('COCINA'));
      expect(pantalla.ruta).toBe('/cocina');
      pantalla.solicitudDeLista();

      await pantalla.navegar('/login', con(null));
      expect(avisoDeLogin()).toBe('');
    });

    it('/estado no necesita sesión ni la consulta', async () => {
      pantalla = await PantallaDePrueba.abrir('/estado', null);
      expect(pantalla.ruta).toBe('/estado');
      await pantalla.responder(pantalla.solicitud('GET', '/api/health'), { status: 'UP' });
      expect(pantalla.texto()).toContain('Sistema disponible');
    });
  });

  describe('cuando la sesión termina', () => {
    const pagado = crearPedido(1, { estado: 'PAGADO', version: 1 });
    const comprobarElRegreso = async () => {
      expect(pantalla.ruta).toBe('/login');
      expect(avisoDeLogin()).toBe(SESION_TERMINADA);
      // Ni la pantalla anterior sigue consultando ni se repite la acción
      await pantalla.avanzar(60_000);
    };

    it('la actualización automática lleva a /login con el aviso', async () => {
      pantalla = await PantallaDePrueba.abrir('/caja');
      await pantalla.responder(pantalla.solicitud('GET', '/api/catalogo'), CATALOGO);
      await pantalla.responderLista([]);
      await pantalla.avanzar(4_000);
      await sinSesion(pantalla.solicitudDeLista());
      await comprobarElRegreso();
    });

    it('una acción lleva a /login con el aviso y no se repite', async () => {
      pantalla = await PantallaDePrueba.abrir('/cocina');
      await pantalla.responderLista([pagado]);
      await pantalla.pulsar('Empezar');
      await sinSesion(pantalla.solicitud('POST', '/api/pedidos/101/empezar'));
      await comprobarElRegreso();
    });

    it('la consulta del catálogo lleva a /login con el aviso', async () => {
      pantalla = await PantallaDePrueba.abrir('/caja');
      await pantalla.responderLista([]);
      await sinSesion(pantalla.solicitud('GET', '/api/catalogo'));
      await comprobarElRegreso();
    });

    it('el aviso ya no está después de iniciar sesión y cerrarla', async () => {
      pantalla = await PantallaDePrueba.abrir('/cocina');
      await sinSesion(pantalla.solicitudDeLista());
      expect(avisoDeLogin()).toBe(SESION_TERMINADA);

      const consulta = () => pantalla.solicitud('GET', '/api/sesion');
      await pantalla.marcar('Cocina');
      await pantalla.escribir('Contraseña', 'mi-clave-secreta');
      await pantalla.pulsar('Entrar');
      await pantalla.responder(consulta(), { estacion: null });
      await pantalla.responder(pantalla.solicitud('POST', '/api/sesion'), { estacion: 'COCINA' });
      await pantalla.responder(consulta(), { estacion: 'COCINA' });
      await pantalla.avanzar();
      expect(pantalla.ruta).toBe('/cocina');
      await pantalla.responderLista([]);

      await pantalla.pulsar('Cerrar sesión');
      pantalla.solicitud('DELETE', '/api/sesion').flush(null, { status: 204, statusText: '' });
      await pantalla.avanzar();
      await pantalla.responder(consulta(), { estacion: null });
      expect(pantalla.ruta).toBe('/login');
      expect(avisoDeLogin()).toBe('');
    });
  });
});
