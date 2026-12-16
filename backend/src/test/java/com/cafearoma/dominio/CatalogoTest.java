package com.cafearoma.dominio;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.entry;

import org.junit.jupiter.api.Test;

class CatalogoTest {

    @Test
    void tieneLosDiezProductosEnOrden() {
        assertThat(Catalogo.vigente().productos()).containsExactly(
                new Producto(1, "Espresso", Categoria.BEBIDA_CALIENTE, 4000),
                new Producto(2, "Americano", Categoria.BEBIDA_CALIENTE, 4500),
                new Producto(3, "Capuchino", Categoria.BEBIDA_CALIENTE, 6500),
                new Producto(4, "Latte", Categoria.BEBIDA_CALIENTE, 7000),
                new Producto(5, "Chocolate Caliente", Categoria.BEBIDA_CALIENTE, 6000),
                new Producto(6, "Frappé de Café", Categoria.BEBIDA_FRIA, 10000),
                new Producto(7, "Té Helado", Categoria.BEBIDA_FRIA, 7000),
                new Producto(8, "Croissant", Categoria.PANADERIA, 5000),
                new Producto(9, "Muffin de Arándanos", Categoria.PANADERIA, 5500),
                new Producto(10, "Sándwich de Jamón y Queso", Categoria.PANADERIA, 9500));
    }

    @Test
    void lasBebidasCalientesAdmitenTodosLosTamanosYAdicionales() {
        assertThat(Categoria.BEBIDA_CALIENTE.recargosPorTamano()).containsExactly(
                entry(Tamano.PEQUENO, 0L), entry(Tamano.MEDIANO, 1500L), entry(Tamano.GRANDE, 3000L));
        assertThat(Categoria.BEBIDA_CALIENTE.recargosPorAdicional()).containsExactly(
                entry(Adicional.DESLACTOSADA, 1000L), entry(Adicional.SHOT_EXTRA, 2000L),
                entry(Adicional.SIN_AZUCAR, 0L));
    }

    @Test
    void lasBebidasFriasNoAdmitenPequenoNiSinAzucar() {
        assertThat(Categoria.BEBIDA_FRIA.recargosPorTamano()).containsExactly(
                entry(Tamano.MEDIANO, 0L), entry(Tamano.GRANDE, 1500L));
        assertThat(Categoria.BEBIDA_FRIA.recargosPorAdicional()).containsExactly(
                entry(Adicional.DESLACTOSADA, 1000L), entry(Adicional.SHOT_EXTRA, 2000L));
    }

    @Test
    void laPanaderiaNoAdmiteOpciones() {
        assertThat(Categoria.PANADERIA.recargosPorTamano()).isEmpty();
        assertThat(Categoria.PANADERIA.recargosPorAdicional()).isEmpty();
    }
}
