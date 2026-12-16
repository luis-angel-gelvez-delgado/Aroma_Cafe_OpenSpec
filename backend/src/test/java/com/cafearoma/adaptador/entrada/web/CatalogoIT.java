package com.cafearoma.adaptador.entrada.web;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.stream.StreamSupport;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

class CatalogoIT extends PruebaDeApi {

    private static final String OPCIONES_CALIENTES = """
            "tamanos": [
              {"tamano": "PEQUENO", "recargo": 0},
              {"tamano": "MEDIANO", "recargo": 1500},
              {"tamano": "GRANDE", "recargo": 3000}],
            "adicionales": [
              {"adicional": "DESLACTOSADA", "recargo": 1000},
              {"adicional": "SHOT_EXTRA", "recargo": 2000},
              {"adicional": "SIN_AZUCAR", "recargo": 0}]""";
    private static final String OPCIONES_FRIAS = """
            "tamanos": [
              {"tamano": "MEDIANO", "recargo": 0},
              {"tamano": "GRANDE", "recargo": 1500}],
            "adicionales": [
              {"adicional": "DESLACTOSADA", "recargo": 1000},
              {"adicional": "SHOT_EXTRA", "recargo": 2000}]""";
    private static final String SIN_OPCIONES = "\"tamanos\": [], \"adicionales\": []";

    @Test
    void devuelveLosDiezProductosConSusOpciones() {
        JsonNode catalogo = aceptada(get("/api/catalogo"), 200);

        List<JsonNode> productos = StreamSupport.stream(catalogo.spliterator(), false).toList();
        assertThat(productos).containsExactly(
                producto(1, "Espresso", "BEBIDA_CALIENTE", 4000, OPCIONES_CALIENTES),
                producto(2, "Americano", "BEBIDA_CALIENTE", 4500, OPCIONES_CALIENTES),
                producto(3, "Capuchino", "BEBIDA_CALIENTE", 6500, OPCIONES_CALIENTES),
                producto(4, "Latte", "BEBIDA_CALIENTE", 7000, OPCIONES_CALIENTES),
                producto(5, "Chocolate Caliente", "BEBIDA_CALIENTE", 6000, OPCIONES_CALIENTES),
                producto(6, "Frappé de Café", "BEBIDA_FRIA", 10000, OPCIONES_FRIAS),
                producto(7, "Té Helado", "BEBIDA_FRIA", 7000, OPCIONES_FRIAS),
                producto(8, "Croissant", "PANADERIA", 5000, SIN_OPCIONES),
                producto(9, "Muffin de Arándanos", "PANADERIA", 5500, SIN_OPCIONES),
                producto(10, "Sándwich de Jamón y Queso", "PANADERIA", 9500, SIN_OPCIONES));
    }

    private static JsonNode producto(int id, String nombre, String categoria, int precioBase, String opciones) {
        return json("""
                {"id": %d, "nombre": "%s", "categoria": "%s", "precioBase": %d, %s}"""
                .formatted(id, nombre, categoria, precioBase, opciones));
    }
}
