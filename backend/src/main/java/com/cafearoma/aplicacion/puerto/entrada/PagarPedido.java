package com.cafearoma.aplicacion.puerto.entrada;

import com.cafearoma.dominio.Pedido;

public interface PagarPedido {

    Pedido pagar(long id, Long version, Long valorRecibido);
}
