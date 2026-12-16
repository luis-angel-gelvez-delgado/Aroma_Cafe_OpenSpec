package com.cafearoma.dominio;

public final class PedidoNoEncontradoException extends ErrorDeNegocio {

    public PedidoNoEncontradoException(long id) {
        super("No existe el pedido con identificador " + id);
    }
}
