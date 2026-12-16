package com.cafearoma.adaptador.entrada.web;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.junit.jupiter.params.provider.ValueSource;
import tools.jackson.databind.JsonNode;

class CambiosDeEstadoIT extends PruebaDeApi {

    /** Estado de origen de cada acción. */
    private static final Map<String, String> ORIGENES = Map.of(
            "pagar", "EN_ESPERA",
            "cancelar", "EN_ESPERA",
            "empezar", "PAGADO",
            "marcar-listo", "EN_PREPARACION",
            "entregar", "LISTO_PARA_RECOGER");

    @Test
    void recorreTodosLosEstadosHastaLaEntrega() {
        JsonNode registrado = registrar(LATTE, CROISSANTS);
        JsonNode pagado = aceptada(post(ruta(registrado) + "/pagar", cuerpoDelPago(registrado, 30000)), 200);
        JsonNode empezado = ejecutar(pagado, "empezar");
        JsonNode listo = ejecutar(empezado, "marcar-listo");
        JsonNode entregado = ejecutar(listo, "entregar");

        assertThat(Stream.of(registrado, pagado, empezado, listo, entregado)
                .map(pedido -> pedido.get("estado").asString()))
                .containsExactly("EN_ESPERA", "PAGADO", "EN_PREPARACION", "LISTO_PARA_RECOGER", "ENTREGADO");
        assertThat(Stream.of(registrado, pagado, empezado, listo, entregado)
                .map(pedido -> pedido.get("version").asLong()))
                .doesNotHaveDuplicates();
        JsonNode consultado = consultar(registrado);
        assertThat(consultado).isEqualTo(entregado);
        assertThat(consultado.get("lineas")).isEqualTo(registrado.get("lineas"));
        assertThat(consultado.get("total")).isEqualTo(registrado.get("total"));
        assertThat(consultado.get("pago")).isEqualTo(pagado.get("pago"));
    }

    @Test
    void unPedidoCanceladoConservaSusDatos() {
        JsonNode pedido = registrar(LATTE, CROISSANTS);

        JsonNode cancelado = ejecutar(pedido, "cancelar");

        JsonNode consultado = consultar(pedido);
        assertThat(consultado).isEqualTo(cancelado);
        assertThat(consultado.get("estado").asString()).isEqualTo("CANCELADO");
        for (String campo : List.of("numero", "fecha", "registradoEn", "cliente", "modalidad", "lineas", "total")) {
            assertThat(consultado.get(campo)).as(campo).isEqualTo(pedido.get(campo));
        }
    }

    @ParameterizedTest(name = "{0} en {1}")
    @MethodSource("accionesNoPermitidas")
    void rechazaUnaAccionFueraDeSuEstadoDeOrigen(String accion, String estado) {
        JsonNode pedido = pedidoEn(estado);

        rechazada(post(ruta(pedido) + "/" + accion, cuerpoDelPago(pedido, 20000)), 409, "ACCION_NO_PERMITIDA");

        assertThat(consultar(pedido)).isEqualTo(pedido);
    }

    static Stream<Arguments> accionesNoPermitidas() {
        return Stream.of(
                        "EN_ESPERA", "PAGADO", "EN_PREPARACION", "LISTO_PARA_RECOGER", "ENTREGADO", "CANCELADO")
                .flatMap(estado -> ORIGENES.entrySet().stream()
                        .filter(accion -> !accion.getValue().equals(estado))
                        .map(accion -> Arguments.of(accion.getKey(), estado)));
    }

    @ParameterizedTest
    @ValueSource(strings = {"pagar", "cancelar", "empezar", "marcar-listo", "entregar"})
    void cadaAccionExigeLaVersionVigente(String accion) {
        JsonNode pedido = pedidoEn(ORIGENES.get(accion));
        String rutaDeLaAccion = ruta(pedido) + "/" + accion;

        rechazada(post(rutaDeLaAccion, "{\"valorRecibido\": 20000}"), 400, "DATOS_INVALIDOS");
        rechazada(post(rutaDeLaAccion, "{\"version\": 99, \"valorRecibido\": 20000}"), 409, "PEDIDO_MODIFICADO");

        assertThat(consultar(pedido)).isEqualTo(pedido);
    }

    @Test
    void unPagoConLaVersionAnteriorAUnaEdicionSeRechaza() {
        JsonNode consultado = registrar(LATTE);
        JsonNode editado = aceptada(put(ruta(consultado), cuerpoDeLaEdicion(consultado, CROISSANTS)), 200);

        rechazada(post(ruta(consultado) + "/pagar", cuerpoDelPago(consultado, 20000)), 409, "PEDIDO_MODIFICADO");

        assertThat(consultar(consultado)).isEqualTo(editado);
        assertThat(editado.get("estado").asString()).isEqualTo("EN_ESPERA");
    }

    @Test
    void elEstadoSeCompruebaAntesQueLaVersion() {
        JsonNode registrado = registrar(LATTE);
        pagar(registrado);

        rechazada(post(ruta(registrado) + "/cancelar", cuerpoDeLaAccion(registrado)), 409, "ACCION_NO_PERMITIDA");
    }

    @ParameterizedTest
    @ValueSource(strings = {"pagar", "cancelar", "empezar", "marcar-listo", "entregar"})
    void unaAccionSobreUnPedidoInexistenteDevuelve404(String accion) {
        rechazada(post("/api/pedidos/999999/" + accion, "{\"version\": 0, \"valorRecibido\": 20000}"),
                404, "PEDIDO_NO_ENCONTRADO");
    }
}
