package com.cafearoma.adaptador.entrada.web;

import static org.assertj.core.api.Assertions.assertThat;

import com.cafearoma.ClienteDeApi;
import com.cafearoma.PruebaDeIntegracion;
import java.net.http.HttpResponse;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.stream.StreamSupport;
import org.springframework.boot.test.web.server.LocalServerPort;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Solicitudes HTTP a la API, con cuerpos escritos como los enviaría una pantalla. */
abstract class PruebaDeApi extends PruebaDeIntegracion {

    /** Cuesta 13000. */
    static final String LATTE = """
            {"productoId": 4, "tamano": "GRANDE", "adicionales": ["SHOT_EXTRA", "DESLACTOSADA"], "cantidad": 1}""";
    /** Cuestan 15000. */
    static final String CROISSANTS = """
            {"productoId": 8, "tamano": null, "adicionales": [], "cantidad": 3}""";

    private static final JsonMapper JSON = JsonMapper.shared();

    /** Cada prueba inicia sus propias sesiones, que reemplazan a las de la anterior. */
    private final Map<Estacion, ClienteDeApi> clientes = new EnumMap<>(Estacion.class);

    @LocalServerPort
    private int puerto;

    record Respuesta(int codigo, HttpResponse<String> original) {

        static Respuesta de(HttpResponse<String> original) {
            return new Respuesta(original.statusCode(), original);
        }

        JsonNode cuerpo() {
            return json(original.body());
        }

        String cabecera(String nombre) {
            return original.headers().firstValue(nombre).orElse(null);
        }
    }

    static JsonNode json(String texto) {
        return JSON.readTree(texto);
    }

    Respuesta get(String ruta) {
        return enviar("GET", ruta, null);
    }

    Respuesta post(String ruta, String cuerpo) {
        return enviar("POST", ruta, cuerpo);
    }

    Respuesta put(String ruta, String cuerpo) {
        return enviar("PUT", ruta, cuerpo);
    }

    Respuesta enviar(String metodo, String ruta, String cuerpo) {
        return enviar(metodo, ruta, "application/json", cuerpo);
    }

    /** La envía la estación que tiene permiso para la acción. */
    Respuesta enviar(String metodo, String ruta, String tipo, String cuerpo) {
        boolean esDeCocina = ruta.endsWith("/empezar") || ruta.endsWith("/marcar-listo");
        return enviar(cliente(esDeCocina ? Estacion.COCINA : Estacion.CAJA), metodo, ruta, tipo, cuerpo);
    }

    static Respuesta enviar(ClienteDeApi cliente, String metodo, String ruta, String cuerpo) {
        return enviar(cliente, metodo, ruta, "application/json", cuerpo);
    }

    static Respuesta enviar(ClienteDeApi cliente, String metodo, String ruta, String tipo, String cuerpo) {
        return Respuesta.de(cliente.enviar(metodo, ruta, tipo, cuerpo, true));
    }

    /** El navegador de la estación, con la sesión iniciada. */
    synchronized ClienteDeApi cliente(Estacion estacion) {
        return clientes.computeIfAbsent(estacion, nueva -> ClienteDeApi.conSesion(puerto, nueva.name()));
    }

    /** Otro navegador, sin sesión. */
    ClienteDeApi clienteNuevo() {
        return new ClienteDeApi(puerto);
    }

    static String cuerpoDelRegistro(String... lineas) {
        return """
                {"cliente": "Marta", "modalidad": "PARA_LLEVAR", "lineas": [%s]}"""
                .formatted(String.join(",", lineas));
    }

    static String cuerpoDeLaEdicion(JsonNode pedido, String... lineas) {
        return """
                {"version": %s, "cliente": "Luz", "modalidad": "CONSUMO_EN_LOCAL", "lineas": [%s]}"""
                .formatted(pedido.get("version"), String.join(",", lineas));
    }

    static String cuerpoDelPago(JsonNode pedido, Object valorRecibido) {
        return """
                {"version": %s, "valorRecibido": %s}""".formatted(pedido.get("version"), valorRecibido);
    }

    static String cuerpoDeLaAccion(JsonNode pedido) {
        return "{\"version\": %s}".formatted(pedido.get("version"));
    }

    static String ruta(JsonNode pedido) {
        return "/api/pedidos/" + pedido.get("id");
    }

    JsonNode registrar(String... lineas) {
        return aceptada(post("/api/pedidos", cuerpoDelRegistro(lineas)), 201);
    }

    JsonNode consultar(JsonNode pedido) {
        return aceptada(get(ruta(pedido)), 200);
    }

    JsonNode pagar(JsonNode pedido) {
        return aceptada(post(ruta(pedido) + "/pagar", cuerpoDelPago(pedido, 20000)), 200);
    }

    JsonNode ejecutar(JsonNode pedido, String accion) {
        return aceptada(post(ruta(pedido) + "/" + accion, cuerpoDeLaAccion(pedido)), 200);
    }

    /** Registra un pedido de 13000 y lo lleva al estado indicado. */
    JsonNode pedidoEn(String estado) {
        JsonNode pedido = registrar(LATTE);
        if (estado.equals("CANCELADO")) {
            return ejecutar(pedido, "cancelar");
        }
        for (String accion : List.of("pagar", "empezar", "marcar-listo", "entregar")) {
            if (pedido.get("estado").asString().equals(estado)) {
                break;
            }
            pedido = accion.equals("pagar") ? pagar(pedido) : ejecutar(pedido, accion);
        }
        assertThat(pedido.get("estado").asString()).isEqualTo(estado);
        return pedido;
    }

    /** Simula que el pedido se registró cuando el latte costaba 9000. */
    JsonNode conPreciosAnteriores(JsonNode pedido) {
        jdbc.sql("UPDATE linea_pedido SET nombre_producto = 'Latte Clásico', precio_unitario = 9000").update();
        jdbc.sql("UPDATE pedido SET total = 9000").update();
        return consultar(pedido);
    }

    static JsonNode aceptada(Respuesta respuesta, int codigo) {
        assertThat(respuesta.codigo()).as(respuesta.original().body()).isEqualTo(codigo);
        return respuesta.cuerpo();
    }

    /** Comprueba el formato común de los errores y devuelve el mensaje. */
    static String rechazada(Respuesta respuesta, int http, String codigo) {
        assertThat(respuesta.codigo()).as(respuesta.original().body()).isEqualTo(http);
        assertThat(respuesta.cabecera("Content-Type")).startsWith("application/problem+json");
        JsonNode problema = respuesta.cuerpo();
        assertThat(problema.get("status").asInt()).isEqualTo(http);
        assertThat(problema.get("codigo").asString()).isEqualTo(codigo);
        assertThat(problema.get("detail").asString()).isNotBlank();
        return problema.get("detail").asString();
    }

    static List<String> textos(JsonNode lista, String campo) {
        return StreamSupport.stream(lista.spliterator(), false)
                .map(elemento -> elemento.get(campo).asString())
                .toList();
    }
}
