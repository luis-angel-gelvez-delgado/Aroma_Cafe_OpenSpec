package com.cafearoma.adaptador.entrada.web;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

class ErroresDeLaApiIT extends PruebaDeApi {

    @Test
    void elMensajeIndicaLaLineaYElProblema() {
        Respuesta respuesta = post("/api/pedidos", cuerpoDelRegistro(
                LATTE, "{\"productoId\": 7, \"tamano\": \"PEQUENO\", \"cantidad\": 1}"));

        assertThat(rechazada(respuesta, 400, "DATOS_INVALIDOS"))
                .isEqualTo("Línea 2: Té Helado no está disponible en tamaño pequeño");
    }

    @ParameterizedTest
    @ValueSource(strings = {
        "",
        "null",
        "{\"cliente\": ",
        "[]",
        "{\"cliente\": \"Luz\", \"modalidad\": \"DOMICILIO\"}",
        "{\"cliente\": \"Luz\", \"modalidad\": 0}",
        "{\"lineas\": [{\"productoId\": 4, \"tamano\": \"GIGANTE\", \"cantidad\": 1}]}"
    })
    void unCuerpoIlegibleSeRechazaSinRevelarClases(String cuerpo) {
        assertThat(rechazada(post("/api/pedidos", cuerpo), 400, "DATOS_INVALIDOS"))
                .isEqualTo("El cuerpo de la solicitud no es un JSON válido o tiene un valor que no se admite");
    }

    @Test
    void unIdentificadorQueNoEsNumeroSeRechaza() {
        assertThat(rechazada(get("/api/pedidos/abc"), 400, "DATOS_INVALIDOS"))
                .isEqualTo("El valor de 'id' no es válido");
    }

    @ParameterizedTest
    @CsvSource({"DELETE, /api/pedidos/1, 405", "POST, /api/catalogo, 405", "GET, /api/no-existe, 404"})
    void unaRutaOUnMetodoQueNoExisteTieneElMismoFormato(String metodo, String ruta, int codigo) {
        rechazada(enviar(metodo, ruta, null), codigo, "SOLICITUD_NO_ADMITIDA");
    }

    @Test
    void unCuerpoQueNoEsJsonTieneElMismoFormato() {
        rechazada(enviar("POST", "/api/pedidos", "text/plain", cuerpoDelRegistro(LATTE)),
                415, "SOLICITUD_NO_ADMITIDA");
    }
}
