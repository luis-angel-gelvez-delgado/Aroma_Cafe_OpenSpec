package com.cafearoma.aplicacion.puerto.entrada;

import com.cafearoma.dominio.EstadoPedido;
import com.cafearoma.dominio.Pedido;
import java.util.List;

public interface ConsultarPedidos {

    Pedido consultar(long id);

    /** Pedidos en alguno de los estados, que deben ser activos, por orden de llegada. */
    List<Pedido> listarActivos(List<EstadoPedido> estados);
}
