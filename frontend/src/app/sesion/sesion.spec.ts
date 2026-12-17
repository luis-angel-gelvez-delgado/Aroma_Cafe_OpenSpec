import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Observable } from 'rxjs';
import { Sesion } from './sesion';

describe('Sesion', () => {
  let sesion: Sesion;
  let http: HttpTestingController;

  const solicitud = (method: string) => http.expectOne({ method, url: '/api/sesion' });
  const resultadoDe = (envio: Observable<unknown>) => {
    const resultado = { valores: [] as unknown[], fallo: vi.fn() };
    envio.subscribe({
      next: (valor) => resultado.valores.push(valor),
      error: resultado.fallo,
    });
    return resultado;
  };

  beforeEach(() => {
    vi.useFakeTimers();
    document.cookie = 'XSRF-TOKEN=anterior';
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    sesion = TestBed.inject(Sesion);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    document.cookie = 'XSRF-TOKEN=; max-age=0';
    vi.useRealTimers();
  });

  it.each(['CAJA', 'COCINA', null])('consulta la estación de la sesión: %s', (estacion) => {
    const { valores } = resultadoDe(sesion.consultar());
    solicitud('GET').flush({ estacion });
    expect(valores).toEqual([estacion]);
  });

  it('consulta la sesión antes de enviar las credenciales y usa el token recién entregado', () => {
    const { valores } = resultadoDe(sesion.iniciar('CAJA', 'clave+con&signos=1'));
    http.expectNone({ method: 'POST', url: '/api/sesion' });
    const consulta = solicitud('GET');
    document.cookie = 'XSRF-TOKEN=nuevo';
    consulta.flush({ estacion: null });

    const { request } = solicitud('POST');
    expect(request.serializeBody()).toBe('cuenta=CAJA&clave=clave%2Bcon%26signos=1');
    expect(request.detectContentTypeHeader()).toContain('application/x-www-form-urlencoded');
    expect(request.headers.get('X-XSRF-TOKEN')).toBe('nuevo');
    expect(valores).toEqual([]);
  });

  it('cierra la sesión con el token', () => {
    const { valores } = resultadoDe(sesion.cerrar());
    const cierre = solicitud('DELETE');
    expect(cierre.request.body).toBeNull();
    expect(cierre.request.headers.get('X-XSRF-TOKEN')).toBe('anterior');
    cierre.flush(null, { status: 204, statusText: 'No Content' });
    expect(valores).toHaveLength(1);
  });

  const comprobarElLimite = (metodo: string, fallo: ReturnType<typeof vi.fn>) => {
    const pendiente = solicitud(metodo);
    vi.advanceTimersByTime(9_999);
    expect(fallo).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(fallo).toHaveBeenCalledOnce();
    expect(pendiente.cancelled).toBe(true);
  };

  it('la consulta falla a los 10 segundos sin respuesta', () => {
    comprobarElLimite('GET', resultadoDe(sesion.consultar()).fallo);
  });

  it('el inicio de sesión falla a los 10 segundos sin respuesta', () => {
    const { fallo } = resultadoDe(sesion.iniciar('CAJA', 'clave-de-caja'));
    solicitud('GET').flush({ estacion: null });
    comprobarElLimite('POST', fallo);
  });

  it('el cierre falla a los 10 segundos sin respuesta', () => {
    comprobarElLimite('DELETE', resultadoDe(sesion.cerrar()).fallo);
  });
});
