package com.cafearoma.aplicacion.servicio;

import com.cafearoma.aplicacion.puerto.entrada.ConsultarCatalogo;
import com.cafearoma.dominio.Catalogo;
import org.springframework.stereotype.Service;

@Service
class ServicioDeCatalogo implements ConsultarCatalogo {

    private final Catalogo catalogo;

    ServicioDeCatalogo(Catalogo catalogo) {
        this.catalogo = catalogo;
    }

    @Override
    public Catalogo consultar() {
        return catalogo;
    }
}
