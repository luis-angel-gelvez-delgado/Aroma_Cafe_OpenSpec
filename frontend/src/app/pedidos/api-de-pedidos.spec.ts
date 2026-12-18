import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Observable } from 'rxjs';
import { ApiDePedidos } from './api-de-pedidos';
import { DatosDelPedido } from './tipos';

describe('ApiDePedidos', () => {
  let api: ApiDePedidos;
  let http: HttpTestingController;

  const pedido = { id: 8, version: 3 };
  const datos: DatosDelPedido = {
    cliente: 'Marta',
    modalidad: 'PARA_LLEVAR',
    lineas: [{ productoId: 4, tamano: 'GRANDE', adicionales: ['SHOT_EXTRA'], cantidad: 2 }],
  };

  const solicitudes: [string, () => Observable<unknown>, string, string, unknown][] = [
    ['catalogo', () => api.catalogo(), 'GET', '/api/catalogo', null],
    [
      'listar',
      () => api.listar(['PAGADO', 'EN_PREPARACION']),
      'GET',
      '/api/pedidos?estado=PAGADO&estado=EN_PREPARACION',
      null,
    ],
    [
      'historial con todos los filtros',
      () =>
        api.historial(
          { desde: '2026-12-01', hasta: '2026-12-17', estado: 'ENTREGADO', cliente: 'marta' },
          2,
        ),
      'GET',
      '/api/pedidos/historial?desde=2026-12-01&hasta=2026-12-17&estado=ENTREGADO&cliente=marta&pagina=2',
      null,
    ],
    [
      'historial sin estado ni cliente',
      () =>
        api.historial({ desde: '2026-12-17', hasta: '2026-12-17', estado: null, cliente: '' }, 1),
      'GET',
      '/api/pedidos/historial?desde=2026-12-17&hasta=2026-12-17&pagina=1',
      null,
    ],
    ['consultar', () => api.consultar(8), 'GET', '/api/pedidos/8', null],
    ['registrar', () => api.registrar(datos), 'POST', '/api/pedidos', datos],
    ['editar', () => api.editar(pedido, datos), 'PUT', '/api/pedidos/8', { version: 3, ...datos }],
    [
      'pagar',
      () => api.pagar(pedido, 20000),
      'POST',
      '/api/pedidos/8/pagar',
      { version: 3, valorRecibido: 20000 },
    ],
    ['cancelar', () => api.cancelar(pedido), 'POST', '/api/pedidos/8/cancelar', { version: 3 }],
    ['empezar', () => api.empezar(pedido), 'POST', '/api/pedidos/8/empezar', { version: 3 }],
    [
      'marcarListo',
      () => api.marcarListo(pedido),
      'POST',
      '/api/pedidos/8/marcar-listo',
      { version: 3 },
    ],
    ['entregar', () => api.entregar(pedido), 'POST', '/api/pedidos/8/entregar', { version: 3 }],
  ];

  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(ApiDePedidos);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    vi.useRealTimers();
  });

  it.each(solicitudes)('%s envía la solicitud esperada', (_, enviar, metodo, ruta, cuerpo) => {
    const recibido: unknown[] = [];
    enviar().subscribe((respuesta) => recibido.push(respuesta));
    const { request } = http.expectOne((solicitud) => solicitud.urlWithParams === ruta);
    expect(request.method).toBe(metodo);
    expect(request.body).toEqual(cuerpo);
  });

  it.each(solicitudes)('%s falla a los 10 segundos sin respuesta', (_, enviar, _metodo, ruta) => {
    const fallo = vi.fn();
    enviar().subscribe({ error: fallo });
    const solicitud = http.expectOne(({ urlWithParams }) => urlWithParams === ruta);

    vi.advanceTimersByTime(9_999);
    expect(fallo).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(fallo).toHaveBeenCalledOnce();
    expect(solicitud.cancelled).toBe(true);
  });
});
