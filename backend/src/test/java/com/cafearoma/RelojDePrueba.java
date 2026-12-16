package com.cafearoma;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;

/** Reloj detenido que cada prueba mueve a voluntad. */
public class RelojDePrueba extends Clock {

    private volatile Instant ahora = Instant.EPOCH;

    public void fijar(Instant instante) {
        ahora = instante;
    }

    public void avanzar(Duration duracion) {
        ahora = ahora.plus(duracion);
    }

    @Override
    public Instant instant() {
        return ahora;
    }

    @Override
    public ZoneId getZone() {
        return ZoneOffset.UTC;
    }

    @Override
    public Clock withZone(ZoneId zona) {
        throw new UnsupportedOperationException();
    }
}
