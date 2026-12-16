package com.cafearoma.adaptador.entrada.web;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import tools.jackson.databind.JsonNode;

class PagoEnEfectivoIT extends PruebaDeApi {

    @ParameterizedTest
    @CsvSource({"20000, 7000", "13000, 0"})
    void registraElPagoYCalculaElCambio(long valorRecibido, long cambio) {
        JsonNode pedido = registrar(LATTE);
        reloj.avanzar(Duration.ofMinutes(2));

        JsonNode pagado = aceptada(pagarCon(pedido, valorRecibido), 200);

        assertThat(pagado.get("estado").asString()).isEqualTo("PAGADO");
        assertThat(pagado.get("pago")).isEqualTo(json("""
                {"valorRecibido": %d, "cambio": %d, "pagadoEn": "2026-12-16T15:06:05.120Z"}"""
                .formatted(valorRecibido, cambio)));
        assertThat(consultar(pedido)).isEqualTo(pagado);
    }

    @Test
    void unValorInsuficienteSeRechazaYSePuedeIntentarDeNuevo() {
        JsonNode pedido = registrar(LATTE);

        rechazada(pagarCon(pedido, 12999), 422, "PAGO_INSUFICIENTE");
        assertThat(consultar(pedido)).isEqualTo(pedido);

        JsonNode pagado = aceptada(pagarCon(pedido, 13000), 200);
        assertThat(pagado.get("estado").asString()).isEqualTo("PAGADO");
    }

    @ParameterizedTest
    @ValueSource(strings = {"null", "0", "-20000", "13000.5", "\"veinte mil\"", "99999999999999999999"})
    void unValorInvalidoSeRechaza(String valorRecibido) {
        JsonNode pedido = registrar(LATTE);

        rechazada(pagarCon(pedido, valorRecibido), 400, "DATOS_INVALIDOS");

        assertThat(consultar(pedido)).isEqualTo(pedido);
    }

    @Test
    void elValorRecibidoEsObligatorio() {
        JsonNode pedido = registrar(LATTE);

        rechazada(post(ruta(pedido) + "/pagar", cuerpoDeLaAccion(pedido)), 400, "DATOS_INVALIDOS");

        assertThat(consultar(pedido)).isEqualTo(pedido);
    }

    @ParameterizedTest
    @ValueSource(strings = {"PAGADO", "EN_PREPARACION", "LISTO_PARA_RECOGER", "ENTREGADO", "CANCELADO"})
    void soloSePagaUnPedidoEnEspera(String estado) {
        JsonNode pedido = pedidoEn(estado);

        rechazada(pagarCon(pedido, 50000), 409, "ACCION_NO_PERMITIDA");

        assertThat(consultar(pedido)).isEqualTo(pedido);
    }

    @Test
    void cobraElTotalGuardadoAunqueElPrecioVigenteSeaOtro() {
        JsonNode pedido = conPreciosAnteriores(registrar(LATTE));

        JsonNode pagado = aceptada(pagarCon(pedido, 10000), 200);

        assertThat(pagado.get("total").asLong()).isEqualTo(9000);
        assertThat(pagado.get("pago").get("cambio").asLong()).isEqualTo(1000);
        assertThat(pagado.get("lineas")).isEqualTo(pedido.get("lineas"));
    }

    private Respuesta pagarCon(JsonNode pedido, Object valorRecibido) {
        return post(ruta(pedido) + "/pagar", cuerpoDelPago(pedido, valorRecibido));
    }
}
