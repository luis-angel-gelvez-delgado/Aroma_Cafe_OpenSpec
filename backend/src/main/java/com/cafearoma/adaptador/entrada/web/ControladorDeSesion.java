package com.cafearoma.adaptador.entrada.web;

import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/** El inicio y el cierre de sesión los atiende Spring Security. Ver {@link ConfiguracionDeSeguridad}. */
@RestController
class ControladorDeSesion {

    /** Spring entrega {@code null} cuando la solicitud es anónima. */
    @GetMapping("/api/sesion")
    RespuestaDeSesion consultar(Authentication autenticacion) {
        return RespuestaDeSesion.de(autenticacion);
    }
}
