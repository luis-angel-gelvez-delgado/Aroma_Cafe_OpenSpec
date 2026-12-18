package com.cafearoma.dominio;

import java.util.List;

/**
 * Parte de los pedidos que cumplen un filtro.
 *
 * @param pagina empieza en 1
 */
public record PaginaDePedidos(List<Pedido> pedidos, int pagina, int totalDePaginas, long totalDePedidos) {

    public PaginaDePedidos {
        pedidos = List.copyOf(pedidos);
    }
}
