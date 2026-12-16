package com.cafearoma.adaptador.entrada.web;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import tools.jackson.databind.JsonNode;

class RegistroDePedidosIT extends PruebaDeApi {

    @Test
    void registraUnPedidoYLoDevuelveCompleto() {
        Respuesta respuesta = post("/api/pedidos", """
                {"cliente": " Marta Ñáñez ", "modalidad": "PARA_LLEVAR", "lineas": [%s, %s]}"""
                .formatted(LATTE, CROISSANTS));

        JsonNode pedido = aceptada(respuesta, 201);
        assertThat(respuesta.cabecera("Location")).isEqualTo(ruta(pedido));
        assertThat(pedido).isEqualTo(json("""
                {
                  "id": %s,
                  "numero": 1,
                  "fecha": "2026-12-16",
                  "registradoEn": "2026-12-16T15:04:05.120Z",
                  "estado": "EN_ESPERA",
                  "version": 0,
                  "cliente": "Marta Ñáñez",
                  "modalidad": "PARA_LLEVAR",
                  "lineas": [
                    {"productoId": 4, "producto": "Latte", "tamano": "GRANDE",
                     "adicionales": ["DESLACTOSADA", "SHOT_EXTRA"],
                     "cantidad": 1, "precioUnitario": 13000, "subtotal": 13000},
                    {"productoId": 8, "producto": "Croissant", "tamano": null, "adicionales": [],
                     "cantidad": 3, "precioUnitario": 5000, "subtotal": 15000}
                  ],
                  "total": 28000,
                  "pago": null
                }""".formatted(pedido.get("id"))));
        assertThat(consultar(pedido)).isEqualTo(pedido);
    }

    @Test
    void conservaElOrdenDeUnMismoProductoConOpcionesDistintas() {
        JsonNode pedido = registrar(linea(4, "\"PEQUENO\"", 1), linea(4, "\"GRANDE\"", 1), linea(4, "\"PEQUENO\"", 1));

        assertThat(textos(consultar(pedido).get("lineas"), "tamano")).containsExactly("PEQUENO", "GRANDE", "PEQUENO");
    }

    @ParameterizedTest
    @CsvSource({
        "4, GRANDE, '\"SHOT_EXTRA\", \"DESLACTOSADA\"', 1, 13000, 13000",
        "6, GRANDE, '', 1, 11500, 11500",
        "3, MEDIANO, '\"SIN_AZUCAR\"', 2, 8000, 16000"
    })
    void calculaLosPrecios(
            int producto, String tamano, String adicionales, int cantidad, long precioUnitario, long subtotal) {
        JsonNode pedido = registrar("""
                {"productoId": %d, "tamano": "%s", "adicionales": [%s], "cantidad": %d}"""
                .formatted(producto, tamano, adicionales == null ? "" : adicionales, cantidad), CROISSANTS);

        JsonNode linea = pedido.get("lineas").get(0);
        assertThat(linea.get("precioUnitario").asLong()).isEqualTo(precioUnitario);
        assertThat(linea.get("subtotal").asLong()).isEqualTo(subtotal);
        assertThat(pedido.get("total").asLong()).isEqualTo(subtotal + 15000);
    }

    @Test
    void ignoraLosPreciosDeLaSolicitud() {
        JsonNode pedido = registrar("""
                {"productoId": 1, "tamano": "PEQUENO", "cantidad": 1, "precioUnitario": 1, "subtotal": 1}""");

        assertThat(pedido.get("lineas").get(0).get("precioUnitario").asLong()).isEqualTo(4000);
        assertThat(pedido.get("total").asLong()).isEqualTo(4000);
    }

    @Test
    void numeraLosPedidosAunqueHayaOtrosEnEspera() {
        assertThat(List.of(numero(registrar(LATTE)), numero(registrar(LATTE)), numero(registrar(CROISSANTS))))
                .containsExactly(1, 2, 3);
    }

    @Test
    void reiniciaElNumeroALaMedianocheDeColombia() {
        reloj.fijar(Instant.parse("2026-12-17T04:58:00Z"));
        registrar(LATTE);
        reloj.fijar(Instant.parse("2026-12-17T04:59:00Z"));
        JsonNode antes = registrar(LATTE);
        reloj.fijar(Instant.parse("2026-12-17T05:00:00Z"));
        JsonNode despues = registrar(LATTE);

        assertThat(numero(antes)).isEqualTo(2);
        assertThat(antes.get("fecha").asString()).isEqualTo("2026-12-16");
        assertThat(numero(despues)).isEqualTo(1);
        assertThat(despues.get("fecha").asString()).isEqualTo("2026-12-17");
    }

    @Test
    void losRegistrosSimultaneosRecibenNumerosConsecutivos() throws Exception {
        int solicitudes = 20;
        CountDownLatch salida = new CountDownLatch(1);
        List<Integer> numeros = new ArrayList<>();

        try (ExecutorService hilos = Executors.newFixedThreadPool(solicitudes)) {
            List<Future<JsonNode>> pedidos = IntStream.range(0, solicitudes)
                    .mapToObj(i -> hilos.submit(() -> {
                        salida.await();
                        return registrar(LATTE);
                    }))
                    .toList();
            salida.countDown();
            for (Future<JsonNode> pedido : pedidos) {
                numeros.add(numero(pedido.get()));
            }
        }

        assertThat(numeros).containsExactlyInAnyOrderElementsOf(
                IntStream.rangeClosed(1, solicitudes).boxed().toList());
    }

    @ParameterizedTest
    @ValueSource(strings = {
        "{'modalidad': 'PARA_LLEVAR', 'lineas': [LATTE]}",
        "{'cliente': '   ', 'modalidad': 'PARA_LLEVAR', 'lineas': [LATTE]}",
        "{'cliente': 'NOMBRE_LARGO', 'modalidad': 'PARA_LLEVAR', 'lineas': [LATTE]}",
        "{'cliente': 'Luz', 'lineas': [LATTE]}",
        "{'cliente': 'Luz', 'modalidad': 'PARA_LLEVAR'}",
        "{'cliente': 'Luz', 'modalidad': 'PARA_LLEVAR', 'lineas': []}",
        "{'cliente': 'Luz', 'modalidad': 'PARA_LLEVAR', 'lineas': [null]}"
    })
    void rechazaUnPedidoIncompletoSinGuardarloNiGastarNumero(String cuerpo) {
        registrar(LATTE);

        rechazada(post("/api/pedidos", cuerpo
                .replace('\'', '"').replace("NOMBRE_LARGO", "a".repeat(101)).replace("LATTE", LATTE)),
                400, "DATOS_INVALIDOS");

        assertThat(contarPedidos()).isEqualTo(1);
        assertThat(numero(registrar(LATTE))).isEqualTo(2);
    }

    @ParameterizedTest
    @ValueSource(strings = {
        "{'productoId': 99, 'tamano': 'GRANDE', 'cantidad': 1}",
        "{'productoId': 4, 'cantidad': 1}",
        "{'productoId': 7, 'tamano': 'PEQUENO', 'cantidad': 1}",
        "{'productoId': 8, 'tamano': 'GRANDE', 'cantidad': 1}",
        "{'productoId': 6, 'tamano': 'GRANDE', 'adicionales': ['SIN_AZUCAR'], 'cantidad': 1}",
        "{'productoId': 9, 'adicionales': ['DESLACTOSADA'], 'cantidad': 1}",
        "{'productoId': 4, 'tamano': 'GRANDE', 'adicionales': ['SHOT_EXTRA', 'SHOT_EXTRA'], 'cantidad': 1}",
        "{'productoId': 8}",
        "{'productoId': 8, 'cantidad': 0}",
        "{'productoId': 8, 'cantidad': 100}",
        "{'productoId': 8, 'cantidad': 1.5}"
    })
    void unaLineaInvalidaRechazaTodoElPedido(String linea) {
        rechazada(post("/api/pedidos", cuerpoDelRegistro(LATTE, linea.replace('\'', '"'))), 400, "DATOS_INVALIDOS");

        assertThat(contarPedidos()).isZero();
        assertThat(numero(registrar(LATTE))).isEqualTo(1);
    }

    @Test
    void unPedidoConservaElNombreYLosPreciosConQueSeGuardo() {
        JsonNode pedido = conPreciosAnteriores(registrar(LATTE));

        JsonNode linea = pedido.get("lineas").get(0);
        assertThat(linea.get("producto").asString()).isEqualTo("Latte Clásico");
        assertThat(linea.get("precioUnitario").asLong()).isEqualTo(9000);
        assertThat(pedido.get("total").asLong()).isEqualTo(9000);
    }

    @Test
    void consultaUnPedidoPagado() {
        JsonNode pagado = pedidoEn("PAGADO");

        assertThat(consultar(pagado).get("pago")).isEqualTo(json("""
                {"valorRecibido": 20000, "cambio": 7000, "pagadoEn": "2026-12-16T15:04:05.120Z"}"""));
    }

    @ParameterizedTest
    @ValueSource(strings = {"EN_ESPERA", "CANCELADO"})
    void indicaQueUnPedidoNoTienePago(String estado) {
        JsonNode pedido = consultar(pedidoEn(estado));

        assertThat(pedido.get("estado").asString()).isEqualTo(estado);
        assertThat(pedido.get("pago").isNull()).isTrue();
    }

    @Test
    void unPedidoInexistenteDevuelve404() {
        rechazada(get("/api/pedidos/999999"), 404, "PEDIDO_NO_ENCONTRADO");
    }

    private int contarPedidos() {
        return jdbc.sql("SELECT COUNT(*) FROM pedido").query(Integer.class).single();
    }

    private static int numero(JsonNode pedido) {
        return pedido.get("numero").asInt();
    }

    private static String linea(int producto, String tamano, int cantidad) {
        return """
                {"productoId": %d, "tamano": %s, "adicionales": [], "cantidad": %d}"""
                .formatted(producto, tamano, cantidad);
    }
}
