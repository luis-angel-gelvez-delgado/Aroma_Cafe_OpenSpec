package com.cafearoma.adaptador.entrada.web;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import tools.jackson.databind.JsonNode;

class EdicionDePedidosIT extends PruebaDeApi {

    @Test
    void reemplazaLosDatosYConservaLaIdentidad() {
        JsonNode original = registrar(LATTE);
        reloj.avanzar(Duration.ofDays(1));

        JsonNode editado = aceptada(
                put(ruta(original), cuerpoDeLaEdicion(original, CROISSANTS, LATTE)), 200);

        assertThat(editado.get("cliente").asString()).isEqualTo("Luz");
        assertThat(editado.get("modalidad").asString()).isEqualTo("CONSUMO_EN_LOCAL");
        assertThat(textos(editado.get("lineas"), "producto")).containsExactly("Croissant", "Latte");
        assertThat(editado.get("total").asLong()).isEqualTo(28000);
        assertThat(editado.get("estado").asString()).isEqualTo("EN_ESPERA");
        assertThat(editado.get("version")).isNotEqualTo(original.get("version"));
        for (String campo : new String[] {"id", "numero", "fecha", "registradoEn"}) {
            assertThat(editado.get(campo)).as(campo).isEqualTo(original.get(campo));
        }
        assertThat(consultar(original)).isEqualTo(editado);
    }

    @Test
    void cambiarSoloLasLineasCambiaLaVersion() {
        JsonNode original = registrar("{\"productoId\": 1, \"tamano\": \"GRANDE\", \"cantidad\": 1}");

        JsonNode editado = aceptada(put(ruta(original), """
                {"version": %s, "cliente": "Marta", "modalidad": "PARA_LLEVAR",
                 "lineas": [{"productoId": 7, "tamano": "MEDIANO", "cantidad": 1}]}"""
                .formatted(original.get("version"))), 200);

        assertThat(editado.get("total")).isEqualTo(original.get("total"));
        assertThat(editado.get("version")).isNotEqualTo(original.get("version"));
    }

    @Test
    void unaEdicionInvalidaConservaLosDatosAnteriores() {
        JsonNode original = registrar(LATTE);

        rechazada(put(ruta(original), cuerpoDeLaEdicion(original, CROISSANTS, "{\"productoId\": 99, \"cantidad\": 1}")),
                400, "DATOS_INVALIDOS");

        assertThat(consultar(original)).isEqualTo(original);
    }

    @ParameterizedTest
    @ValueSource(strings = {"PAGADO", "EN_PREPARACION", "LISTO_PARA_RECOGER", "ENTREGADO", "CANCELADO"})
    void soloSeEditaUnPedidoEnEspera(String estado) {
        JsonNode pedido = pedidoEn(estado);

        rechazada(put(ruta(pedido), cuerpoDeLaEdicion(pedido, CROISSANTS)), 409, "ACCION_NO_PERMITIDA");

        assertThat(consultar(pedido)).isEqualTo(pedido);
    }

    @Test
    void recalculaTodasLasLineasConLosPreciosVigentes() {
        JsonNode pedido = conPreciosAnteriores(registrar(LATTE));

        JsonNode editado = aceptada(put(ruta(pedido), cuerpoDeLaEdicion(pedido, LATTE, CROISSANTS)), 200);

        assertThat(textos(editado.get("lineas"), "producto")).containsExactly("Latte", "Croissant");
        assertThat(textos(editado.get("lineas"), "precioUnitario")).containsExactly("13000", "5000");
        assertThat(editado.get("total").asLong()).isEqualTo(28000);
    }

    @Test
    void exigeLaVersion() {
        JsonNode pedido = registrar(LATTE);

        rechazada(put(ruta(pedido), cuerpoDelRegistro(CROISSANTS)), 400, "DATOS_INVALIDOS");

        assertThat(consultar(pedido)).isEqualTo(pedido);
    }

    @Test
    void rechazaUnaVersionDesactualizada() {
        JsonNode original = registrar(LATTE);
        JsonNode editado = aceptada(put(ruta(original), cuerpoDeLaEdicion(original, CROISSANTS)), 200);

        rechazada(put(ruta(original), cuerpoDeLaEdicion(original, LATTE, LATTE)), 409, "PEDIDO_MODIFICADO");

        assertThat(consultar(original)).isEqualTo(editado);
    }

    @Test
    void unPedidoInexistenteDevuelve404() {
        rechazada(put("/api/pedidos/999999", cuerpoDeLaEdicion(json("{\"version\": 0}"), LATTE)),
                404, "PEDIDO_NO_ENCONTRADO");
    }
}
