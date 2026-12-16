package com.cafearoma.aplicacion.puerto.entrada;

import com.cafearoma.dominio.DatosDelPedido;
import com.cafearoma.dominio.Pedido;

public interface RegistrarPedido {

    Pedido registrar(DatosDelPedido datos);
}
