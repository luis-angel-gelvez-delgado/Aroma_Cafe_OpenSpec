package com.cafearoma.dominio;

public final class PagoInsuficienteException extends ErrorDeNegocio {

    public PagoInsuficienteException(long valorRecibido, long total) {
        super("El valor recibido (%d) no cubre el total del pedido (%d)".formatted(valorRecibido, total));
    }
}
