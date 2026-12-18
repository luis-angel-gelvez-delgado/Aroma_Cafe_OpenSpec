package com.cafearoma.adaptador.entrada.web;

import com.cafearoma.dominio.PaginaDePedidos;
import java.util.List;

record RespuestaDelHistorial(List<RespuestaDePedido> pedidos, int pagina, int totalDePaginas, long totalDePedidos) {

    static RespuestaDelHistorial de(PaginaDePedidos pagina) {
        return new RespuestaDelHistorial(
                pagina.pedidos().stream().map(RespuestaDePedido::de).toList(),
                pagina.pagina(),
                pagina.totalDePaginas(),
                pagina.totalDePedidos());
    }
}
