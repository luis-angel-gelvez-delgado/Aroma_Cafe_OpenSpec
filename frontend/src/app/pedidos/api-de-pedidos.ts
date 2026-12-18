import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, timeout } from 'rxjs';
import {
  DatosDelPedido,
  EstadoPedido,
  FiltrosDelHistorial,
  PaginaDePedidos,
  Pedido,
  PedidoConsultado,
  Producto,
} from './tipos';

const LIMITE_SIN_RESPUESTA = 10_000;

/** Solicitudes a la API. Todas fallan si pasan 10 segundos sin respuesta. */
@Injectable({ providedIn: 'root' })
export class ApiDePedidos {
  private readonly http = inject(HttpClient);

  catalogo(): Observable<Producto[]> {
    return this.http.get<Producto[]>('/api/catalogo').pipe(timeout(LIMITE_SIN_RESPUESTA));
  }

  listar(estados: readonly EstadoPedido[]): Observable<Pedido[]> {
    return this.http
      .get<Pedido[]>('/api/pedidos', { params: { estado: estados } })
      .pipe(timeout(LIMITE_SIN_RESPUESTA));
  }

  historial(
    { desde, hasta, estado, cliente }: FiltrosDelHistorial,
    pagina: number,
  ): Observable<PaginaDePedidos> {
    return this.http
      .get<PaginaDePedidos>('/api/pedidos/historial', {
        params: { desde, hasta, ...(estado && { estado }), ...(cliente && { cliente }), pagina },
      })
      .pipe(timeout(LIMITE_SIN_RESPUESTA));
  }

  consultar(id: number): Observable<Pedido> {
    return this.http.get<Pedido>(`/api/pedidos/${id}`).pipe(timeout(LIMITE_SIN_RESPUESTA));
  }

  registrar(datos: DatosDelPedido): Observable<Pedido> {
    return this.http.post<Pedido>('/api/pedidos', datos).pipe(timeout(LIMITE_SIN_RESPUESTA));
  }

  editar({ id, version }: PedidoConsultado, datos: DatosDelPedido): Observable<Pedido> {
    return this.http
      .put<Pedido>(`/api/pedidos/${id}`, { version, ...datos })
      .pipe(timeout(LIMITE_SIN_RESPUESTA));
  }

  pagar(pedido: PedidoConsultado, valorRecibido: number): Observable<Pedido> {
    return this.accion(pedido, 'pagar', { valorRecibido });
  }

  cancelar(pedido: PedidoConsultado): Observable<Pedido> {
    return this.accion(pedido, 'cancelar');
  }

  empezar(pedido: PedidoConsultado): Observable<Pedido> {
    return this.accion(pedido, 'empezar');
  }

  marcarListo(pedido: PedidoConsultado): Observable<Pedido> {
    return this.accion(pedido, 'marcar-listo');
  }

  entregar(pedido: PedidoConsultado): Observable<Pedido> {
    return this.accion(pedido, 'entregar');
  }

  private accion(
    { id, version }: PedidoConsultado,
    nombre: string,
    datos = {},
  ): Observable<Pedido> {
    return this.http
      .post<Pedido>(`/api/pedidos/${id}/${nombre}`, { version, ...datos })
      .pipe(timeout(LIMITE_SIN_RESPUESTA));
  }
}
