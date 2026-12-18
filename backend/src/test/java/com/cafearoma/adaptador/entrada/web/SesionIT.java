package com.cafearoma.adaptador.entrada.web;

import static org.assertj.core.api.Assertions.assertThat;

import com.cafearoma.ClienteDeApi;
import jakarta.servlet.ServletContext;
import java.time.Duration;
import java.util.List;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.EnumSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import tools.jackson.databind.JsonNode;

class SesionIT extends PruebaDeApi {

    private static final String EN_ESPERA = "/api/pedidos?estado=EN_ESPERA";

    @Autowired
    private ServletContext servidor;

    @Nested
    class Inicio {

        @ParameterizedTest
        @EnumSource(Estacion.class)
        void cadaCuentaIniciaSesion(Estacion estacion) {
            ClienteDeApi cliente = clienteNuevo();

            Respuesta respuesta = Respuesta.de(cliente.iniciarSesion(estacion.name()));

            assertThat(aceptada(respuesta, 200)).isEqualTo(json("{\"estacion\": \"%s\"}".formatted(estacion)));
            assertThat(respuesta.cabecera("Content-Type")).startsWith("application/json");
            assertThat(estacionDe(cliente)).isEqualTo(estacion.name());
            aceptada(enviar(cliente, "GET", EN_ESPERA, null), 200);
        }

        @Test
        void laPaginaNoPuedeLeerLaCookieNiOtroSitioEnviarla() {
            Respuesta respuesta = Respuesta.de(clienteNuevo().iniciarSesion("CAJA"));

            assertThat(cookiesDe(respuesta)).filteredOn(cookie -> cookie.startsWith("JSESSIONID="))
                    .singleElement().asString().contains("HttpOnly").contains("SameSite=Strict");
        }

        @Test
        void elIdentificadorCambiaCadaVez() {
            ClienteDeApi cliente = cliente(Estacion.CAJA);
            String anterior = cliente.cookie("JSESSIONID").orElseThrow();

            aceptada(Respuesta.de(cliente.iniciarSesion("CAJA")), 200);

            assertThat(cliente.cookie("JSESSIONID").orElseThrow()).isNotEqualTo(anterior);
            aceptada(enviar(cliente, "GET", EN_ESPERA, null), 200);
            cliente.cambiarCookieDeSesion(anterior);
            rechazada(enviar(cliente, "GET", EN_ESPERA, null), 401, "SESION_REQUERIDA");
        }

        @ParameterizedTest
        @ValueSource(strings = {
            "cuenta=CAJA&clave=clave-incorrecta",
            "cuenta=CAJA&clave=clave-de-prueba-cocina",
            "cuenta=GERENCIA&clave=clave-de-prueba-caja",
            "cuenta=CAJA",
            "clave=clave-de-prueba-caja",
            ""
        })
        void todasLasCredencialesIncorrectasSeRechazanIgual(String formulario) {
            ClienteDeApi cliente = clienteNuevo();

            Respuesta respuesta = Respuesta.de(cliente.iniciarSesion(formulario, true));

            assertThat(rechazada(respuesta, 401, "CREDENCIALES_INVALIDAS"))
                    .isEqualTo("La estación o la contraseña no son correctas");
            assertThat(cliente.cookie("JSESSIONID")).isEmpty();
            assertThat(estacionDe(cliente)).isNull();
        }

        @Test
        void unIntentoFallidoNoCierraLaSesionActiva() {
            ClienteDeApi caja = cliente(Estacion.CAJA);

            rechazada(Respuesta.de(clienteNuevo().iniciarSesion("cuenta=CAJA&clave=clave-incorrecta", true)),
                    401, "CREDENCIALES_INVALIDAS");

            aceptada(enviar(caja, "GET", EN_ESPERA, null), 200);
        }
    }

    @Nested
    class UnaPorCuenta {

        @Test
        void iniciarSesionEnOtroEquipoCierraLaAnterior() {
            ClienteDeApi primero = cliente(Estacion.CAJA);
            ClienteDeApi segundo = clienteNuevo();

            aceptada(Respuesta.de(segundo.iniciarSesion("CAJA")), 200);

            rechazada(enviar(primero, "GET", EN_ESPERA, null), 401, "SESION_REQUERIDA");
            rechazada(enviar(primero, "GET", EN_ESPERA, null), 401, "SESION_REQUERIDA");
            aceptada(enviar(segundo, "GET", EN_ESPERA, null), 200);
        }

        @Test
        void unaAccionDesdeLaSesionReemplazadaNoCambiaElPedido() {
            JsonNode pedido = registrar(LATTE);
            ClienteDeApi primero = cliente(Estacion.CAJA);
            ClienteDeApi segundo = clienteNuevo();
            aceptada(Respuesta.de(segundo.iniciarSesion("CAJA")), 200);

            rechazada(enviar(primero, "POST", ruta(pedido) + "/pagar", cuerpoDelPago(pedido, 20000)),
                    401, "SESION_REQUERIDA");

            assertThat(aceptada(enviar(segundo, "GET", ruta(pedido), null), 200)).isEqualTo(pedido);
        }

        @Test
        void lasDosEstacionesTrabajanALaVez() {
            ClienteDeApi caja = cliente(Estacion.CAJA);
            ClienteDeApi cocina = cliente(Estacion.COCINA);

            assertThat(estacionDe(caja)).isEqualTo("CAJA");
            assertThat(estacionDe(cocina)).isEqualTo("COCINA");
        }

        @Test
        void elEquipoReemplazadoPuedeRecuperarLaSesion() {
            ClienteDeApi primero = cliente(Estacion.CAJA);
            ClienteDeApi segundo = clienteNuevo();
            aceptada(Respuesta.de(segundo.iniciarSesion("CAJA")), 200);

            aceptada(Respuesta.de(primero.iniciarSesion("CAJA")), 200);

            aceptada(enviar(primero, "GET", EN_ESPERA, null), 200);
            rechazada(enviar(segundo, "GET", EN_ESPERA, null), 401, "SESION_REQUERIDA");
        }

        @ParameterizedTest
        @CsvSource(quoteCharacter = '`', value = {
            "/api/health, {\"status\": \"UP\"}",
            "/api/sesion, {\"estacion\": null}"
        })
        void laSesionReemplazadaConservaLasRutasPublicas(String ruta, String esperado) {
            ClienteDeApi primero = cliente(Estacion.CAJA);
            aceptada(Respuesta.de(clienteNuevo().iniciarSesion("CAJA")), 200);

            assertThat(aceptada(enviar(primero, "GET", ruta, null), 200)).isEqualTo(json(esperado));
        }
    }

    @Nested
    class Final {

        @Test
        void venceTrasDoceHorasSinSolicitudes() {
            assertThat(Duration.ofMinutes(servidor.getSessionTimeout())).isEqualTo(Duration.ofHours(12));
        }

        /** Es lo que envía una estación cuando su sesión venció o el backend se reinició. */
        @Test
        void unaCookieDesconocidaNoEsUnaSesion() {
            ClienteDeApi cliente = cliente(Estacion.CAJA);
            cliente.cambiarCookieDeSesion("0123456789ABCDEF0123456789ABCDEF");

            rechazada(enviar(cliente, "GET", EN_ESPERA, null), 401, "SESION_REQUERIDA");
            rechazada(enviar(cliente, "POST", "/api/pedidos", cuerpoDelRegistro(LATTE)), 401, "SESION_REQUERIDA");
            assertThat(estacionDe(cliente)).isNull();
        }

        @Test
        void unaSesionCerradaYaNoSirve() {
            ClienteDeApi cliente = cliente(Estacion.CAJA);
            String cookie = cliente.cookie("JSESSIONID").orElseThrow();

            assertThat(enviar(cliente, "DELETE", "/api/sesion", null).codigo()).isEqualTo(204);

            assertThat(cliente.cookie("JSESSIONID")).contains(cookie);
            rechazada(enviar(cliente, "GET", EN_ESPERA, null), 401, "SESION_REQUERIDA");
            assertThat(estacionDe(cliente)).isNull();
            aceptada(Respuesta.de(cliente.iniciarSesion("CAJA")), 200);
        }

        @Test
        void cerrarSinUnaSesionTambienResponde204() {
            ClienteDeApi cliente = clienteNuevo();
            assertThat(estacionDe(cliente)).isNull();

            assertThat(enviar(cliente, "DELETE", "/api/sesion", null).codigo()).isEqualTo(204);
        }
    }

    @ParameterizedTest
    @ValueSource(strings = {"/api/catalogo", "/api/pedidos/1", EN_ESPERA,
        "/api/pedidos/historial?desde=2026-12-16&hasta=2026-12-16"})
    void lasConsultasExigenUnaSesion(String ruta) {
        ClienteDeApi cliente = clienteNuevo();

        rechazada(enviar(cliente, "GET", ruta, null), 401, "SESION_REQUERIDA");

        assertThat(cliente.cookie("JSESSIONID")).isEmpty();
    }

    @Nested
    class TokenContraOtrosSitios {

        @Test
        void unPagoSinElTokenSeRechaza() {
            JsonNode pedido = registrar(LATTE);

            rechazada(sinToken(cliente(Estacion.CAJA), "POST", ruta(pedido) + "/pagar", cuerpoDelPago(pedido, 20000)),
                    403, "SOLICITUD_NO_VERIFICADA");

            assertThat(consultar(pedido)).isEqualTo(pedido);
        }

        @Test
        void iniciarSesionExigeElToken() {
            ClienteDeApi cliente = clienteNuevo();

            rechazada(Respuesta.de(cliente.iniciarSesion("cuenta=CAJA&clave=clave-de-prueba-caja", false)),
                    403, "SOLICITUD_NO_VERIFICADA");

            assertThat(estacionDe(cliente)).isNull();
        }

        @Test
        void cerrarLaSesionExigeElToken() {
            ClienteDeApi caja = cliente(Estacion.CAJA);

            rechazada(sinToken(caja, "DELETE", "/api/sesion", null), 403, "SOLICITUD_NO_VERIFICADA");

            assertThat(estacionDe(caja)).isEqualTo("CAJA");
        }

        @Test
        void unaConsultaNoLoNecesita() {
            aceptada(sinToken(cliente(Estacion.CAJA), "GET", EN_ESPERA, null), 200);
        }

        @Test
        void consultarLaSesionLoEntregaEnUnaCookieQueLaPaginaPuedeLeer() {
            Respuesta respuesta = enviar(clienteNuevo(), "GET", "/api/sesion", null);

            assertThat(cookiesDe(respuesta)).singleElement().asString()
                    .startsWith("XSRF-TOKEN=").doesNotContain("HttpOnly");
        }

        private static Respuesta sinToken(ClienteDeApi cliente, String metodo, String ruta, String cuerpo) {
            return Respuesta.de(cliente.enviar(metodo, ruta, "application/json", cuerpo, false));
        }
    }

    private static String estacionDe(ClienteDeApi cliente) {
        JsonNode estacion = aceptada(enviar(cliente, "GET", "/api/sesion", null), 200).get("estacion");
        return estacion.isNull() ? null : estacion.asString();
    }

    private static List<String> cookiesDe(Respuesta respuesta) {
        return respuesta.original().headers().allValues("Set-Cookie");
    }
}
