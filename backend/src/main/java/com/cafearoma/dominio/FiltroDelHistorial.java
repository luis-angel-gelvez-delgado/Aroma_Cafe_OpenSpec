package com.cafearoma.dominio;

import java.time.LocalDate;

/**
 * Pedidos que se buscan en el historial.
 *
 * @param desde primer día del rango, incluido
 * @param hasta último día del rango, incluido
 * @param estado nulo si se buscan todos
 * @param cliente parte del nombre, sin espacios alrededor. Vacío si se buscan todos
 */
public record FiltroDelHistorial(LocalDate desde, LocalDate hasta, EstadoPedido estado, String cliente) {

    private static final int ANIO_MAXIMO = 9999;

    public FiltroDelHistorial {
        comprobar(desde, "inicial");
        comprobar(hasta, "final");
        if (desde.isAfter(hasta)) {
            throw new DatosInvalidosException("La fecha inicial no puede ser posterior a la final");
        }
        cliente = cliente == null ? "" : cliente.strip();
    }

    private static void comprobar(LocalDate fecha, String nombre) {
        if (fecha == null) {
            throw new DatosInvalidosException("Indica la fecha " + nombre);
        }
        if (fecha.getYear() < 1 || fecha.getYear() > ANIO_MAXIMO) {
            throw new DatosInvalidosException("La fecha " + nombre + " no es válida");
        }
    }
}
