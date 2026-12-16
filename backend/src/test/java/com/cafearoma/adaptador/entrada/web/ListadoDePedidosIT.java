package com.cafearoma.adaptador.entrada.web;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import tools.jackson.databind.JsonNode;

class ListadoDePedidosIT extends PruebaDeApi {

    @Test
    void devuelveLosPedidosCompletosDeLosEstadosConsultados() {
        pedidoEn("EN_ESPERA");
        JsonNode pagado = pedidoEn("PAGADO");
        reloj.avanzar(Duration.ofSeconds(1));
        JsonNode empezado = pedidoEn("EN_PREPARACION");
        JsonNode listo = pedidoEn("LISTO_PARA_RECOGER");
        pedidoEn("ENTREGADO");
        pedidoEn("CANCELADO");

        assertThat(listar("?estado=PAGADO&estado=EN_PREPARACION")).containsExactly(pagado, empezado);
        assertThat(listar("?estado=LISTO_PARA_RECOGER")).containsExactly(listo);
    }

    @Test
    void incluyeLosPedidosDeDiasAnteriores() {
        JsonNode deAyer = registrar(LATTE);
        reloj.avanzar(Duration.ofDays(1));
        JsonNode deHoy = registrar(CROISSANTS);

        assertThat(listar("?estado=EN_ESPERA")).containsExactly(deAyer, deHoy);
        assertThat(deAyer.get("fecha").asString()).isEqualTo("2026-12-16");
        assertThat(deHoy.get("fecha").asString()).isEqualTo("2026-12-17");
    }

    @Test
    void ordenaLosPedidosEnEsperaPorHoraDeRegistro() {
        reloj.avanzar(Duration.ofMinutes(5));
        JsonNode segundo = registrar(LATTE);
        // Se registra después, pero con una hora anterior: el orden no depende del identificador
        reloj.fijar(AHORA);
        JsonNode primero = registrar(LATTE);

        assertThat(listar("?estado=EN_ESPERA")).containsExactly(primero, segundo);
    }

    @Test
    void ordenaLosPedidosPagadosPorHoraDePago() {
        JsonNode a = registrar(LATTE);
        reloj.avanzar(Duration.ofMinutes(1));
        JsonNode b = registrar(LATTE);
        reloj.avanzar(Duration.ofMinutes(1));
        JsonNode bPagado = pagar(b);
        reloj.avanzar(Duration.ofMinutes(1));
        JsonNode aPagado = pagar(a);

        assertThat(listar("?estado=PAGADO")).containsExactly(bPagado, aPagado);
    }

    @Test
    void sinPedidosDevuelveUnaListaVacia() {
        pedidoEn("PAGADO");

        assertThat(listar("?estado=EN_ESPERA")).isEmpty();
    }

    @ParameterizedTest
    @ValueSource(strings = {
        "", "?estado=", "?estado=ENTREGADO", "?estado=CANCELADO", "?estado=OTRO", "?estado=PAGADO&estado=ENTREGADO"
    })
    void rechazaUnEstadoAusenteONoActivo(String parametros) {
        rechazada(get("/api/pedidos" + parametros), 400, "DATOS_INVALIDOS");
    }

    private JsonNode listar(String parametros) {
        return aceptada(get("/api/pedidos" + parametros), 200);
    }
}
