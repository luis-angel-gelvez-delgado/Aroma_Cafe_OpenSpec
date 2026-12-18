package com.cafearoma.dominio;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatExceptionOfType;

import java.time.LocalDate;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;

class FiltroDelHistorialTest {

    private static final LocalDate HOY = LocalDate.of(2026, 12, 17);

    @Test
    void aceptaUnSoloDia() {
        FiltroDelHistorial filtro = new FiltroDelHistorial(HOY, HOY, EstadoPedido.CANCELADO, "Marta");

        assertThat(filtro.desde()).isEqualTo(filtro.hasta()).isEqualTo(HOY);
        assertThat(filtro.estado()).isEqualTo(EstadoPedido.CANCELADO);
    }

    @Test
    void recortaElNombre() {
        assertThat(new FiltroDelHistorial(HOY, HOY, null, "  Ana José ").cliente()).isEqualTo("Ana José");
    }

    @ParameterizedTest
    @NullSource
    @ValueSource(strings = {"", "   "})
    void sinNombreNoFiltra(String cliente) {
        assertThat(new FiltroDelHistorial(HOY, HOY, null, cliente).cliente()).isEmpty();
    }

    @ParameterizedTest
    @CsvSource({
        "2026-12-18, 2026-12-17, La fecha inicial no puede ser posterior a la final",
        ", 2026-12-17, Indica la fecha inicial",
        "2026-12-17, , Indica la fecha final",
        "2026-12-17, +12026-12-17, La fecha final no es válida",
        "0000-12-17, 2026-12-17, La fecha inicial no es válida"
    })
    void rechazaUnRangoInvalido(LocalDate desde, LocalDate hasta, String mensaje) {
        assertThatExceptionOfType(DatosInvalidosException.class)
                .isThrownBy(() -> new FiltroDelHistorial(desde, hasta, null, null))
                .withMessage(mensaje);
    }
}
