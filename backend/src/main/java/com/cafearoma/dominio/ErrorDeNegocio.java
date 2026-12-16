package com.cafearoma.dominio;

/** Rechazo de una solicitud por una regla de negocio. El mensaje se le puede mostrar al usuario. */
public abstract sealed class ErrorDeNegocio extends RuntimeException
        permits DatosInvalidosException, PedidoNoEncontradoException, AccionNoPermitidaException,
                PedidoModificadoException, PagoInsuficienteException {

    protected ErrorDeNegocio(String mensaje) {
        super(mensaje);
    }
}
