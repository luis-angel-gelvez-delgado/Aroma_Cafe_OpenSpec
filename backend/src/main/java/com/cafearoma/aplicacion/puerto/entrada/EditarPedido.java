package com.cafearoma.aplicacion.puerto.entrada;

import com.cafearoma.dominio.DatosDelPedido;
import com.cafearoma.dominio.Pedido;

public interface EditarPedido {

    Pedido editar(long id, Long version, DatosDelPedido datos);
}
