package com.cafearoma.adaptador.entrada.web;

import com.cafearoma.aplicacion.puerto.entrada.ConsultarCatalogo;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
class ControladorDeCatalogo {

    private final ConsultarCatalogo catalogo;

    ControladorDeCatalogo(ConsultarCatalogo catalogo) {
        this.catalogo = catalogo;
    }

    @GetMapping("/api/catalogo")
    List<RespuestaDeProducto> consultar() {
        return catalogo.consultar().productos().stream().map(RespuestaDeProducto::de).toList();
    }
}
