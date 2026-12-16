package com.cafearoma.dominio;

import java.time.Instant;
import java.time.temporal.ChronoUnit;

/** Pago en efectivo, en pesos. */
public record Pago(long valorRecibido, long cambio, Instant pagadoEn) {

    static Pago crear(long total, Long valorRecibido, Instant ahora) {
        if (valorRecibido == null || valorRecibido <= 0) {
            throw new DatosInvalidosException("El valor recibido debe ser un entero positivo en pesos");
        }
        if (valorRecibido < total) {
            throw new PagoInsuficienteException(valorRecibido, total);
        }
        return new Pago(valorRecibido, valorRecibido - total, ahora.truncatedTo(ChronoUnit.MILLIS));
    }
}
