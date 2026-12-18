package com.cafearoma.adaptador.entrada.web;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import tools.jackson.databind.JsonNode;

class HistorialIT extends PruebaDeApi {

    private static final String DIA_16 = "?desde=2026-12-16&hasta=2026-12-16";
    private static final String DIA_17 = "?desde=2026-12-17&hasta=2026-12-17";

    @Test
    void incluyeLosPedidosEnTodosLosEstadosComoEnSuConsulta() {
        JsonNode enEspera = pedidoEn("EN_ESPERA");
        JsonNode pagado = pedidoEn("PAGADO");
        JsonNode enPreparacion = pedidoEn("EN_PREPARACION");
        JsonNode listo = pedidoEn("LISTO_PARA_RECOGER");
        JsonNode entregado = pedidoEn("ENTREGADO");
        JsonNode cancelado = pedidoEn("CANCELADO");

        JsonNode historial = historial(DIA_16);

        assertThat(historial.get("pedidos"))
                .containsExactly(cancelado, entregado, listo, enPreparacion, pagado, enEspera);
        assertThat(historial.get("pagina").asInt()).isEqualTo(1);
        assertThat(historial.get("totalDePaginas").asInt()).isEqualTo(1);
        assertThat(historial.get("totalDePedidos").asInt()).isEqualTo(6);
        assertThat(entregado.get("total").asInt()).isEqualTo(13000);
        assertThat(entregado.get("pago").get("valorRecibido").asInt()).isEqualTo(20000);
        assertThat(entregado.get("pago").get("cambio").asInt()).isEqualTo(7000);
        assertThat(cancelado.get("pago").isNull()).isTrue();
        assertThat(cancelado.get("lineas")).hasSize(1);
    }

    @Test
    void consultarNoModificaLosPedidos() {
        JsonNode pedido = pedidoEn("PAGADO");

        historial(DIA_16);

        assertThat(consultar(pedido)).isEqualTo(pedido);
    }

    @Test
    void conservaLosPreciosDeLaVenta() {
        JsonNode anterior = conPreciosAnteriores(registrar(LATTE));

        JsonNode encontrado = historial(DIA_16).get("pedidos").get(0);

        assertThat(encontrado).isEqualTo(anterior);
        assertThat(encontrado.get("total").asInt()).isEqualTo(9000);
    }

    @Test
    void usaLaFechaDeRegistroEnColombia() {
        reloj.fijar(Instant.parse("2026-12-18T04:30:00Z")); // 23:30 del 17 en Colombia
        JsonNode deNoche = registrar(LATTE);

        assertThat(historial(DIA_17).get("pedidos")).containsExactly(deNoche);
        assertThat(historial("?desde=2026-12-18&hasta=2026-12-18").get("pedidos")).isEmpty();
    }

    @Test
    void unPedidoPagadoAlDiaSiguienteSigueEnSuFecha() {
        JsonNode pedido = registrar(LATTE);
        reloj.avanzar(Duration.ofDays(1));
        JsonNode pagado = pagar(pedido);

        assertThat(historial(DIA_16).get("pedidos")).containsExactly(pagado);
        assertThat(historial(DIA_17).get("pedidos")).isEmpty();
    }

    @Test
    void combinaLosFiltros() {
        JsonNode entregado = pedidoEn("ENTREGADO");
        JsonNode cancelado = pedidoEn("CANCELADO");

        assertThat(historial(DIA_16 + "&estado=ENTREGADO&cliente=MARTA").get("pedidos")).containsExactly(entregado);
        assertThat(historial(DIA_16 + "&estado=CANCELADO").get("pedidos")).containsExactly(cancelado);
        assertThat(historial(DIA_16 + "&estado=&cliente=%20%20").get("pedidos"))
                .containsExactly(cancelado, entregado);
        assertThat(historial(DIA_16 + "&cliente=%25").get("pedidos")).isEmpty();
    }

    @Test
    void sinCoincidenciasDevuelveTotalesEnCero() {
        assertThat(historial(DIA_16)).isEqualTo(json("""
                {"pedidos": [], "pagina": 1, "totalDePaginas": 0, "totalDePedidos": 0}"""));
    }

    @Test
    void devuelveVeintePedidosPorPagina() {
        for (int i = 0; i < 21; i++) {
            registrar(CROISSANTS);
        }

        assertThat(historial(DIA_16).get("pedidos")).hasSize(20);
        JsonNode segunda = historial(DIA_16 + "&pagina=2");
        assertThat(textos(segunda.get("pedidos"), "numero")).isEqualTo(List.of("1"));
        assertThat(segunda.get("pagina").asInt()).isEqualTo(2);
        JsonNode posterior = historial(DIA_16 + "&pagina=1000000");
        assertThat(posterior.get("pedidos")).isEmpty();
        assertThat(posterior.get("totalDePaginas").asInt()).isEqualTo(2);
        assertThat(posterior.get("totalDePedidos").asInt()).isEqualTo(21);
    }

    @Test
    void explicaQueElRangoEstaAlReves() {
        assertThat(rechazada(get("/api/pedidos/historial?desde=2026-12-17&hasta=2026-12-16"), 400, "DATOS_INVALIDOS"))
                .isEqualTo("La fecha inicial no puede ser posterior a la final");
    }

    @ParameterizedTest
    @ValueSource(strings = {
        "",
        "?desde=2026-12-16",
        "?hasta=2026-12-16",
        "?desde=&hasta=2026-12-16",
        "?desde=2026-02-30&hasta=2026-12-16",
        "?desde=16/12/2026&hasta=2026-12-16",
        "?desde=2026-12-16&hasta=12026-12-16",
        "?desde=2026-12-16&hasta=%2B12026-12-16",
        DIA_16 + "&estado=OTRO",
        DIA_16 + "&pagina=0",
        DIA_16 + "&pagina=-1",
        DIA_16 + "&pagina=1000001",
        DIA_16 + "&pagina=99999999999",
        DIA_16 + "&pagina=abc"
    })
    void rechazaDatosInvalidos(String parametros) {
        rechazada(get("/api/pedidos/historial" + parametros), 400, "DATOS_INVALIDOS");
    }

    private JsonNode historial(String parametros) {
        return aceptada(get("/api/pedidos/historial" + parametros), 200);
    }
}
