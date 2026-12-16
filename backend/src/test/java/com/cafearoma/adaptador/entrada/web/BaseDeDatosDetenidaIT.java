package com.cafearoma.adaptador.entrada.web;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.SpringBootTest.WebEnvironment;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.test.annotation.DirtiesContext;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.mysql.MySQLContainer;

/** Usa su propio contenedor porque lo detiene. */
@Testcontainers
@DirtiesContext
@SpringBootTest(webEnvironment = WebEnvironment.RANDOM_PORT)
class BaseDeDatosDetenidaIT {

    @Container
    @ServiceConnection
    private static final MySQLContainer MYSQL = new MySQLContainer("mysql:8.4");

    @LocalServerPort
    private int puerto;

    @Test
    void devuelveUnMensajeGenericoSinDatosInternos() throws Exception {
        MYSQL.stop();

        HttpResponse<String> respuesta = HttpClient.newHttpClient().send(
                HttpRequest.newBuilder(URI.create("http://localhost:" + puerto + "/api/pedidos/1")).build(),
                HttpResponse.BodyHandlers.ofString());

        // El cuerpo exacto garantiza que no hay trazas, consultas, clases ni datos de conexión
        assertThat(respuesta.statusCode()).isEqualTo(500);
        assertThat(respuesta.headers().firstValue("Content-Type").orElseThrow())
                .startsWith("application/problem+json");
        assertThat(PruebaDeApi.json(respuesta.body())).isEqualTo(PruebaDeApi.json("""
                {
                  "title": "Internal Server Error",
                  "status": 500,
                  "detail": "Ocurrió un error en el sistema. Inténtalo de nuevo en unos minutos",
                  "instance": "/api/pedidos/1",
                  "codigo": "ERROR_INTERNO"
                }"""));
    }
}
