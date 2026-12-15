import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../app.routes';

describe('PaginaEstado', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;

  const texto = () =>
    harness.routeNativeElement?.querySelector('[role="status"]')?.textContent?.trim();

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    // También comprueba la redirección provisional desde la raíz
    harness = await RouterTestingHarness.create('/');
  });

  it('indica que está comprobando mientras no hay respuesta', () => {
    expect(texto()).toBe('Comprobando el sistema…');
    http.expectOne('/api/health');
  });

  it('muestra "Sistema disponible" si la API informa UP', () => {
    http.expectOne('/api/health').flush({ status: 'UP' });
    harness.detectChanges();
    expect(texto()).toBe('Sistema disponible');
  });

  it('muestra "Sistema no disponible" si la API informa DOWN', () => {
    http
      .expectOne('/api/health')
      .flush({ status: 'DOWN' }, { status: 503, statusText: 'Service Unavailable' });
    harness.detectChanges();
    expect(texto()).toBe('Sistema no disponible');
  });

  it('muestra "Sistema no disponible" si el backend no responde', () => {
    http.expectOne('/api/health').error(new ProgressEvent('error'));
    harness.detectChanges();
    expect(texto()).toBe('Sistema no disponible');
  });
});
