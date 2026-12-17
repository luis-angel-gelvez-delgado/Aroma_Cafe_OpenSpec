package com.cafearoma.adaptador.entrada.web;

import org.springframework.security.core.Authentication;

/** @param estacion {@code null} si no hay una sesión activa */
record RespuestaDeSesion(Estacion estacion) {

    static RespuestaDeSesion de(Authentication autenticacion) {
        return new RespuestaDeSesion(autenticacion == null ? null : Estacion.valueOf(autenticacion.getName()));
    }
}
