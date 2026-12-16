package com.cafearoma.dominio;

import static com.cafearoma.dominio.Adicional.DESLACTOSADA;
import static com.cafearoma.dominio.Adicional.SHOT_EXTRA;
import static com.cafearoma.dominio.Adicional.SIN_AZUCAR;
import static com.cafearoma.dominio.Tamano.GRANDE;
import static com.cafearoma.dominio.Tamano.MEDIANO;
import static com.cafearoma.dominio.Tamano.PEQUENO;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatExceptionOfType;
import static org.junit.jupiter.params.provider.Arguments.arguments;

import java.util.Arrays;
import java.util.List;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;

class LineaTest {

    @ParameterizedTest
    @MethodSource
    void calculaElPrecio(DatosDeLinea datos, long precioUnitario, long subtotal) {
        Linea linea = crear(datos);

        assertThat(linea.precioUnitario()).isEqualTo(precioUnitario);
        assertThat(linea.subtotal()).isEqualTo(subtotal);
    }

    static Stream<Arguments> calculaElPrecio() {
        return Stream.of(
                arguments(new DatosDeLinea(4, GRANDE, List.of(SHOT_EXTRA, DESLACTOSADA), 1), 13000, 13000),
                arguments(new DatosDeLinea(6, GRANDE, List.of(), 1), 11500, 11500),
                arguments(new DatosDeLinea(3, MEDIANO, List.of(SIN_AZUCAR), 2), 8000, 16000),
                arguments(new DatosDeLinea(8, null, List.of(), 3), 5000, 15000),
                arguments(new DatosDeLinea(1, PEQUENO, null, 99), 4000, 396000));
    }

    @Test
    void conservaLosDatosDelProductoYOrdenaLosAdicionales() {
        Linea linea = crear(new DatosDeLinea(4, GRANDE, List.of(SHOT_EXTRA, DESLACTOSADA), 1));

        assertThat(linea.productoId()).isEqualTo(4);
        assertThat(linea.producto()).isEqualTo("Latte");
        assertThat(linea.tamano()).isEqualTo(GRANDE);
        assertThat(linea.adicionales()).containsExactly(DESLACTOSADA, SHOT_EXTRA);
    }

    @ParameterizedTest
    @MethodSource
    void rechazaUnaLineaInvalida(DatosDeLinea datos, String mensaje) {
        assertThatExceptionOfType(DatosInvalidosException.class)
                .isThrownBy(() -> crear(datos))
                .withMessage(mensaje);
    }

    static Stream<Arguments> rechazaUnaLineaInvalida() {
        String cantidad = "la cantidad debe ser un entero de 1 a 99";
        return Stream.of(
                arguments(null, "faltan los datos del producto"),
                arguments(new DatosDeLinea(null, GRANDE, List.of(), 1), "falta el producto"),
                arguments(new DatosDeLinea(99, GRANDE, List.of(), 1), "no existe el producto 99"),
                arguments(new DatosDeLinea(4, null, List.of(), 1), "falta el tamaño de Latte"),
                arguments(new DatosDeLinea(7, PEQUENO, List.of(), 1),
                        "Té Helado no está disponible en tamaño pequeño"),
                arguments(new DatosDeLinea(8, GRANDE, List.of(), 1), "Croissant no tiene tamaños"),
                arguments(new DatosDeLinea(6, GRANDE, List.of(SIN_AZUCAR), 1),
                        "Frappé de Café no admite el adicional sin azúcar"),
                arguments(new DatosDeLinea(9, null, List.of(DESLACTOSADA), 1),
                        "Muffin de Arándanos no admite el adicional leche deslactosada"),
                arguments(new DatosDeLinea(4, GRANDE, List.of(SHOT_EXTRA, SHOT_EXTRA), 1),
                        "el adicional shot extra está repetido"),
                arguments(new DatosDeLinea(4, GRANDE, Arrays.asList(SHOT_EXTRA, null), 1),
                        "hay un adicional vacío"),
                arguments(new DatosDeLinea(4, GRANDE, List.of(), null), cantidad),
                arguments(new DatosDeLinea(4, GRANDE, List.of(), 0), cantidad),
                arguments(new DatosDeLinea(4, GRANDE, List.of(), -1), cantidad),
                arguments(new DatosDeLinea(4, GRANDE, List.of(), 100), cantidad));
    }

    private static Linea crear(DatosDeLinea datos) {
        return Linea.crear(datos, Catalogo.vigente());
    }
}
