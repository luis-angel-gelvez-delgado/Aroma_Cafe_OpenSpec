package com.cafearoma.aplicacion.puerto.entrada;

import com.cafearoma.dominio.Pedido;

public interface CambiarEstadoDelPedido {

    Pedido cancelar(long id, Long version);

    Pedido empezar(long id, Long version);

    Pedido marcarListo(long id, Long version);

    Pedido entregar(long id, Long version);
}
