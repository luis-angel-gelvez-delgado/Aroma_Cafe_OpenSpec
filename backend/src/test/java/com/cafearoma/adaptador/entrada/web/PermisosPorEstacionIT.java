package com.cafearoma.adaptador.entrada.web;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Set;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.EnumSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;
import tools.jackson.databind.JsonNode;

class PermisosPorEstacionIT extends PruebaDeApi {

    private static final Set<RequestMethod> CONSULTAS =
            Set.of(RequestMethod.GET, RequestMethod.HEAD, RequestMethod.OPTIONS, RequestMethod.TRACE);

    @Autowired
    @Qualifier("requestMappingHandlerMapping")
    private RequestMappingHandlerMapping endpoints;

    @Test
    void soloCajaRegistra() {
        rechazada(enviar(cliente(Estacion.COCINA), "POST", "/api/pedidos", cuerpoDelRegistro(LATTE)),
                403, "PERMISO_DENEGADO");
        assertThat(jdbc.sql("SELECT COUNT(*) FROM pedido").query(Integer.class).single()).isZero();

        aceptada(enviar(cliente(Estacion.CAJA), "POST", "/api/pedidos", cuerpoDelRegistro(LATTE)), 201);
    }

    @Test
    void soloCajaEdita() {
        JsonNode pedido = registrar(LATTE);

        soloLaPuedeHacer(Estacion.CAJA, pedido, "PUT", ruta(pedido), cuerpoDeLaEdicion(pedido, CROISSANTS));
    }

    @ParameterizedTest
    @CsvSource({
        "CAJA, cancelar, EN_ESPERA",
        "CAJA, pagar, EN_ESPERA",
        "CAJA, entregar, LISTO_PARA_RECOGER",
        "COCINA, empezar, PAGADO",
        "COCINA, marcar-listo, EN_PREPARACION"
    })
    void cadaCambioDeEstadoEsDeUnaEstacion(Estacion estacion, String accion, String estado) {
        JsonNode pedido = pedidoEn(estado);

        soloLaPuedeHacer(estacion, pedido, "POST", ruta(pedido) + "/" + accion, cuerpoDelPago(pedido, 20000));
    }

    @ParameterizedTest
    @EnumSource(Estacion.class)
    void lasDosEstacionesConsultan(Estacion estacion) {
        JsonNode pedido = registrar(LATTE);

        for (String ruta : List.of("/api/catalogo", "/api/pedidos?estado=EN_ESPERA", ruta(pedido))) {
            aceptada(enviar(cliente(estacion), "GET", ruta, null), 200);
        }
    }

    @Test
    void lasDosEstacionesVenElMismoHistorial() {
        JsonNode entregado = pedidoEn("ENTREGADO");
        String historial = "/api/pedidos/historial?desde=2026-12-16&hasta=2026-12-16";

        JsonNode deCaja = aceptada(enviar(cliente(Estacion.CAJA), "GET", historial, null), 200);
        JsonNode deCocina = aceptada(enviar(cliente(Estacion.COCINA), "GET", historial, null), 200);

        assertThat(deCaja.get("pedidos")).containsExactly(entregado);
        assertThat(deCocina).isEqualTo(deCaja);
    }

    @ParameterizedTest
    @ValueSource(strings = {"{\"version\": 0, \"valorRecibido\": 20000}", "{}", "esto no es JSON"})
    void elPermisoSeCompruebaAntesQueElPedidoYLosDatos(String cuerpo) {
        rechazada(enviar(cliente(Estacion.COCINA), "POST", "/api/pedidos/999999/pagar", cuerpo),
                403, "PERMISO_DENEGADO");
    }

    /** Un endpoint nuevo sin regla quedaría abierto a las dos estaciones. */
    @Test
    void cadaEndpointQueModificaDatosRechazaAExactamenteUnaEstacion() {
        List<String> solicitudes = endpoints.getHandlerMethods().entrySet().stream()
                .filter(endpoint -> endpoint.getValue().getBeanType().getPackageName().startsWith("com.cafearoma"))
                .map(endpoint -> endpoint.getKey())
                .flatMap(endpoint -> metodosQueModifican(endpoint.getMethodsCondition().getMethods())
                        .flatMap(metodo -> endpoint.getPatternValues().stream()
                                .map(ruta -> metodo + " " + ruta.replaceAll("\\{[^}]+}", "999999"))))
                .toList();

        assertThat(solicitudes).hasSizeGreaterThanOrEqualTo(7).allSatisfy(solicitud -> {
            String[] metodoYRuta = solicitud.split(" ");
            assertThat(Stream.of(Estacion.values()).filter(estacion ->
                    enviar(cliente(estacion), metodoYRuta[0], metodoYRuta[1], "{}").codigo() == 403))
                    .as("estaciones rechazadas en " + solicitud)
                    .hasSize(1);
        });
    }

    /** Un endpoint que no declara el método los admite todos. */
    private static Stream<RequestMethod> metodosQueModifican(Set<RequestMethod> declarados) {
        return (declarados.isEmpty() ? Stream.of(RequestMethod.values()) : declarados.stream())
                .filter(metodo -> !CONSULTAS.contains(metodo));
    }

    private void soloLaPuedeHacer(Estacion estacion, JsonNode pedido, String metodo, String ruta, String cuerpo) {
        Estacion otra = estacion == Estacion.CAJA ? Estacion.COCINA : Estacion.CAJA;
        rechazada(enviar(cliente(otra), metodo, ruta, cuerpo), 403, "PERMISO_DENEGADO");
        assertThat(consultar(pedido)).isEqualTo(pedido);

        aceptada(enviar(cliente(estacion), metodo, ruta, cuerpo), 200);
    }
}
