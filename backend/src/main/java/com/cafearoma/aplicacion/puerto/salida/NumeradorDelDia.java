package com.cafearoma.aplicacion.puerto.salida;

import java.time.LocalDate;

public interface NumeradorDelDia {

    /**
     * Asigna el número siguiente de la fecha, empezando en 1. Si la transacción en curso se deshace,
     * el número queda libre.
     */
    int siguiente(LocalDate fecha);
}
