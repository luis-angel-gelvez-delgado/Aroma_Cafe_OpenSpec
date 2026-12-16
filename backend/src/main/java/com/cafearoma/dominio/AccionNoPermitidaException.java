package com.cafearoma.dominio;

public final class AccionNoPermitidaException extends ErrorDeNegocio {

    public AccionNoPermitidaException(Accion accion, EstadoPedido estado) {
        super("No se puede %s el pedido porque está %s".formatted(accion.descripcion(), estado.descripcion()));
    }
}
