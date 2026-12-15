import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { EstadoDelSistema } from './estado-del-sistema';

describe('EstadoDelSistema', () => {
  let http: HttpTestingController;
  let resultados: boolean[];

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    resultados = [];
    TestBed.inject(EstadoDelSistema)
      .consultarDisponibilidad()
      .subscribe((disponible) => resultados.push(disponible));
  });

  afterEach(() => http.verify());

  it('está disponible con 200 y UP', () => {
    http.expectOne('/api/health').flush({ status: 'UP' });
    expect(resultados).toEqual([true]);
  });

  it('no está disponible con 503 y DOWN', () => {
    http
      .expectOne('/api/health')
      .flush({ status: 'DOWN' }, { status: 503, statusText: 'Service Unavailable' });
    expect(resultados).toEqual([false]);
  });

  it('no está disponible con 200 y un estado distinto de UP', () => {
    http.expectOne('/api/health').flush({ status: 'UNKNOWN' });
    expect(resultados).toEqual([false]);
  });

  it('no está disponible si falla la red', () => {
    http.expectOne('/api/health').error(new ProgressEvent('error'));
    expect(resultados).toEqual([false]);
  });
});
