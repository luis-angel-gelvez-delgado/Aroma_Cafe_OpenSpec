package com.cafearoma.adaptador.entrada.web;

import org.springframework.http.HttpStatus;

/** Valores de la propiedad {@code codigo} de los errores. Son parte del contrato de la API. */
enum CodigoDeError {
    DATOS_INVALIDOS(HttpStatus.BAD_REQUEST),
    CREDENCIALES_INVALIDAS(HttpStatus.UNAUTHORIZED),
    SESION_REQUERIDA(HttpStatus.UNAUTHORIZED),
    PERMISO_DENEGADO(HttpStatus.FORBIDDEN),
    SOLICITUD_NO_VERIFICADA(HttpStatus.FORBIDDEN),
    PEDIDO_NO_ENCONTRADO(HttpStatus.NOT_FOUND),
    ACCION_NO_PERMITIDA(HttpStatus.CONFLICT),
    PEDIDO_MODIFICADO(HttpStatus.CONFLICT),
    PAGO_INSUFICIENTE(HttpStatus.UNPROCESSABLE_CONTENT),
    ERROR_INTERNO(HttpStatus.INTERNAL_SERVER_ERROR);

    private final HttpStatus estado;

    CodigoDeError(HttpStatus estado) {
        this.estado = estado;
    }

    HttpStatus estado() {
        return estado;
    }
}
