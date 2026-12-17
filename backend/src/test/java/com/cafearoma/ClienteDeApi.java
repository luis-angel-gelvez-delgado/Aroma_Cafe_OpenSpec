package com.cafearoma;

import java.io.IOException;
import java.net.CookieManager;
import java.net.HttpCookie;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpRequest.BodyPublishers;
import java.net.http.HttpResponse;
import java.net.http.HttpResponse.BodyHandlers;
import java.util.Optional;

/** Se comporta como un navegador: guarda las cookies y devuelve el token CSRF en la cabecera. */
public class ClienteDeApi {

    private static final String FORMULARIO = "application/x-www-form-urlencoded";

    private final CookieManager cookies = new CookieManager();
    private final HttpClient cliente = HttpClient.newBuilder().cookieHandler(cookies).build();
    private final String direccion;

    public ClienteDeApi(int puerto) {
        direccion = "http://localhost:" + puerto;
    }

    public static ClienteDeApi conSesion(int puerto, String estacion) {
        ClienteDeApi cliente = new ClienteDeApi(puerto);
        HttpResponse<String> respuesta = cliente.iniciarSesion(estacion);
        if (respuesta.statusCode() != 200) {
            throw new IllegalStateException("No se pudo iniciar sesión: " + respuesta.body());
        }
        return cliente;
    }

    /** Con la contraseña de {@code src/test/resources/config/application.yml}. */
    public HttpResponse<String> iniciarSesion(String estacion) {
        return iniciarSesion("cuenta=" + estacion + "&clave=clave-de-prueba-" + estacion.toLowerCase(), true);
    }

    /** Consulta antes la sesión, que entrega el token, como hace la aplicación web. */
    public HttpResponse<String> iniciarSesion(String formulario, boolean conToken) {
        enviar("GET", "/api/sesion", FORMULARIO, null, false);
        return enviar("POST", "/api/sesion", FORMULARIO, formulario, conToken);
    }

    public HttpResponse<String> enviar(String metodo, String ruta, String tipo, String cuerpo, boolean conToken) {
        HttpRequest.Builder solicitud = HttpRequest.newBuilder(URI.create(direccion + ruta))
                .method(metodo, cuerpo == null ? BodyPublishers.noBody() : BodyPublishers.ofString(cuerpo))
                .header("Content-Type", tipo);
        if (conToken) {
            cookie("XSRF-TOKEN").ifPresent(token -> solicitud.header("X-XSRF-TOKEN", token));
        }
        try {
            return cliente.send(solicitud.build(), BodyHandlers.ofString());
        } catch (IOException e) {
            throw new IllegalStateException(e);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException(e);
        }
    }

    public Optional<String> cookie(String nombre) {
        return cookies.getCookieStore().getCookies().stream()
                .filter(cookie -> cookie.getName().equals(nombre))
                .map(HttpCookie::getValue)
                .findFirst();
    }

    public void cambiarCookieDeSesion(String valor) {
        cookies.getCookieStore().getCookies().stream()
                .filter(cookie -> cookie.getName().equals("JSESSIONID"))
                .forEach(cookie -> cookie.setValue(valor));
    }
}
