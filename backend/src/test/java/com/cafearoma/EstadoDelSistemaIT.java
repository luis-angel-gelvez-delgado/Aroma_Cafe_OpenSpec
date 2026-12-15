package com.cafearoma;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import java.io.IOException;
import java.net.ServerSocket;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.SpringBootTest.WebEnvironment;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.mysql.MySQLContainer;

@Testcontainers
@SpringBootTest(webEnvironment = WebEnvironment.RANDOM_PORT)
class EstadoDelSistemaIT {

    private static final String DISPONIBLE = "{\"status\":\"UP\"}";
    private static final String NO_DISPONIBLE = "{\"status\":\"DOWN\"}";

    @Container
    @ServiceConnection
    private static final MySQLContainer MYSQL = conPuertoFijo(new MySQLContainer("mysql:8.4"));

    private final HttpClient cliente = HttpClient.newHttpClient();

    @LocalServerPort
    private int puerto;

    @Test
    void informaSiLaBaseDeDatosEstaDisponibleSinRevelarDetalles() throws Exception {
        assertThat(consultar("/api/health")).isEqualTo(new Respuesta(200, DISPONIBLE));

        MYSQL.getDockerClient().stopContainerCmd(MYSQL.getContainerId()).exec();
        try {
            long inicio = System.nanoTime();
            Respuesta detenida = consultar("/api/health");
            Duration duracion = Duration.ofNanos(System.nanoTime() - inicio);

            // El cuerpo exacto garantiza que no hay causa técnica ni datos de conexión
            assertThat(detenida).isEqualTo(new Respuesta(503, NO_DISPONIBLE));
            assertThat(duracion).isLessThan(Duration.ofSeconds(5));
        } finally {
            MYSQL.getDockerClient().startContainerCmd(MYSQL.getContainerId()).exec();
        }

        await().atMost(Duration.ofSeconds(90)).pollInterval(Duration.ofSeconds(1)).untilAsserted(
                () -> assertThat(consultar("/api/health")).isEqualTo(new Respuesta(200, DISPONIBLE)));
    }

    @ParameterizedTest
    @ValueSource(strings = {
        "/api", "/api/info", "/api/env", "/api/metrics", "/api/flyway", "/api/beans",
        "/api/health/db", "/api/health/liveness", "/api/health/readiness",
        "/actuator", "/actuator/health"
    })
    void noExponeOtrosEndpointsDeGestion(String ruta) throws Exception {
        assertThat(consultar(ruta).codigo()).isEqualTo(404);
    }

    private Respuesta consultar(String ruta) throws IOException, InterruptedException {
        HttpRequest solicitud = HttpRequest.newBuilder(URI.create("http://localhost:" + puerto + ruta)).build();
        HttpResponse<String> respuesta = cliente.send(solicitud, HttpResponse.BodyHandlers.ofString());
        return new Respuesta(respuesta.statusCode(), respuesta.body());
    }

    /** Docker asigna otro puerto al reiniciar un contenedor, salvo que se publique en uno fijo. */
    private static MySQLContainer conPuertoFijo(MySQLContainer contenedor) {
        try (ServerSocket socket = new ServerSocket(0)) {
            contenedor.setPortBindings(List.of(socket.getLocalPort() + ":" + MySQLContainer.MYSQL_PORT));
            return contenedor;
        } catch (IOException e) {
            throw new IllegalStateException("No hay un puerto libre para MySQL", e);
        }
    }

    private record Respuesta(int codigo, String cuerpo) {
    }
}
