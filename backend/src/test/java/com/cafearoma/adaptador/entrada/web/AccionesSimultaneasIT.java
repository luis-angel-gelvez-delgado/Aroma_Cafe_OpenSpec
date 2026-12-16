package com.cafearoma.adaptador.entrada.web;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.function.Supplier;
import java.util.stream.Stream;
import org.junit.jupiter.api.RepeatedTest;
import tools.jackson.databind.JsonNode;

/** Cada caso se repite porque una sola ejecución puede no coincidir en el tiempo. */
class AccionesSimultaneasIT extends PruebaDeApi {

    private static final int REPETICIONES = 25;

    @RepeatedTest(REPETICIONES)
    void pagarYCancelar() throws Exception {
        JsonNode pedido = registrar(LATTE);

        JsonNode aplicada = soloSeAplicaUna(
                () -> post(ruta(pedido) + "/pagar", cuerpoDelPago(pedido, 20000)),
                () -> post(ruta(pedido) + "/cancelar", cuerpoDeLaAccion(pedido)));

        JsonNode guardado = consultar(pedido);
        assertThat(guardado).isEqualTo(aplicada);
        assertThat(guardado.get("estado").asString()).isIn("PAGADO", "CANCELADO");
        assertThat(guardado.get("pago").isNull()).isEqualTo(guardado.get("estado").asString().equals("CANCELADO"));
    }

    @RepeatedTest(REPETICIONES)
    void dosEdiciones() throws Exception {
        JsonNode pedido = registrar(LATTE);

        JsonNode aplicada = soloSeAplicaUna(
                () -> put(ruta(pedido), cuerpoDeLaEdicion(pedido, CROISSANTS, CROISSANTS)),
                () -> put(ruta(pedido), cuerpoDeLaEdicion(pedido, LATTE, LATTE, LATTE)));

        JsonNode guardado = consultar(pedido);
        assertThat(guardado).isEqualTo(aplicada);
        assertThat(textos(guardado.get("lineas"), "producto")).isIn(
                List.of("Croissant", "Croissant"), List.of("Latte", "Latte", "Latte"));
        assertThat(jdbc.sql("SELECT COUNT(*) FROM linea_pedido").query(Integer.class).single())
                .isEqualTo(guardado.get("lineas").size());
    }

    @RepeatedTest(REPETICIONES)
    void editarYPagar() throws Exception {
        JsonNode pedido = registrar(LATTE);

        JsonNode aplicada = soloSeAplicaUna(
                () -> put(ruta(pedido), cuerpoDeLaEdicion(pedido, CROISSANTS)),
                () -> post(ruta(pedido) + "/pagar", cuerpoDelPago(pedido, 20000)));

        assertThat(consultar(pedido)).isEqualTo(aplicada);
    }

    @RepeatedTest(REPETICIONES)
    void laMismaEdicionDosVeces() throws Exception {
        JsonNode pedido = registrar(LATTE);
        Supplier<Respuesta> edicion = () -> put(ruta(pedido), cuerpoDeLaEdicion(pedido, LATTE));

        JsonNode aplicada = soloSeAplicaUna(edicion, edicion);

        assertThat(consultar(pedido)).isEqualTo(aplicada);
    }

    @RepeatedTest(REPETICIONES)
    void elMismoPagoDosVeces() throws Exception {
        JsonNode pedido = registrar(LATTE);
        Supplier<Respuesta> pago = () -> post(ruta(pedido) + "/pagar", cuerpoDelPago(pedido, 20000));

        JsonNode aplicada = soloSeAplicaUna(pago, pago);

        assertThat(consultar(pedido)).isEqualTo(aplicada);
        assertThat(aplicada.get("version").asLong()).isEqualTo(pedido.get("version").asLong() + 1);
    }

    /** Envía las dos solicitudes a la vez, comprueba que una recibe 200 y la otra 409, y devuelve la aplicada. */
    private static JsonNode soloSeAplicaUna(Supplier<Respuesta> una, Supplier<Respuesta> otra) throws Exception {
        CyclicBarrier salida = new CyclicBarrier(2);
        try (ExecutorService hilos = Executors.newFixedThreadPool(2)) {
            List<Future<Respuesta>> envios = Stream.of(una, otra)
                    .map(solicitud -> hilos.submit(() -> {
                        salida.await();
                        return solicitud.get();
                    }))
                    .toList();
            Respuesta primera = envios.get(0).get();
            Respuesta segunda = envios.get(1).get();

            assertThat(List.of(primera.codigo(), segunda.codigo())).containsExactlyInAnyOrder(200, 409);
            Respuesta aplicada = primera.codigo() == 200 ? primera : segunda;
            Respuesta rechazada = aplicada == primera ? segunda : primera;
            assertThat(rechazada.cuerpo().get("codigo").asString())
                    .isIn("PEDIDO_MODIFICADO", "ACCION_NO_PERMITIDA");
            return aplicada.cuerpo();
        }
    }
}
