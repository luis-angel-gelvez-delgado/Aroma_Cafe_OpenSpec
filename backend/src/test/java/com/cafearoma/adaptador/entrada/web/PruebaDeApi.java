package com.cafearoma.adaptador.entrada.web;

import static org.assertj.core.api.Assertions.assertThat;

import com.cafearoma.PruebaDeIntegracion;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpRequest.BodyPublishers;
import java.net.http.HttpResponse;
import java.net.http.HttpResponse.BodyHandlers;
import java.util.List;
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

    private final HttpClient cliente = HttpClient.newHttpClient();

    @LocalServerPort
    private int puerto;

    record Respuesta(int codigo, HttpResponse<String> original) {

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

    Respuesta enviar(String metodo, String ruta, String tipo, String cuerpo) {
        HttpRequest solicitud = HttpRequest.newBuilder(URI.create("http://localhost:" + puerto + ruta))
                .method(metodo, cuerpo == null ? BodyPublishers.noBody() : BodyPublishers.ofString(cuerpo))
                .header("Content-Type", tipo)
                .build();
        try {
            HttpResponse<String> respuesta = cliente.send(solicitud, BodyHandlers.ofString());
            return new Respuesta(respuesta.statusCode(), respuesta);
        } catch (IOException e) {
            throw new IllegalStateException(e);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException(e);
        }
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
