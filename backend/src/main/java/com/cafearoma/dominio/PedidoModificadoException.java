package com.cafearoma.dominio;

public final class PedidoModificadoException extends ErrorDeNegocio {

    public PedidoModificadoException() {
        super("El pedido cambió desde que se consultó. Consúltalo de nuevo antes de repetir la acción");
    }
}
