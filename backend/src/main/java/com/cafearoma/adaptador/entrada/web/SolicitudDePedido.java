package com.cafearoma.adaptador.entrada.web;

import com.cafearoma.dominio.Adicional;
import com.cafearoma.dominio.DatosDeLinea;
import com.cafearoma.dominio.DatosDelPedido;
import com.cafearoma.dominio.Modalidad;
import com.cafearoma.dominio.Tamano;
import java.util.List;

/**
 * Cuerpo del registro y de la edición. Los tipos admiten nulos para que el dominio detecte lo que falta.
 *
 * @param version solo se usa al editar
 */
record SolicitudDePedido(Long version, String cliente, Modalidad modalidad, List<LineaSolicitada> lineas) {

    record LineaSolicitada(Integer productoId, Tamano tamano, List<Adicional> adicionales, Integer cantidad) {

        DatosDeLinea datos() {
            return new DatosDeLinea(productoId, tamano, adicionales, cantidad);
        }
    }

    DatosDelPedido datos() {
        List<DatosDeLinea> datosDeLineas = lineas == null
                ? null
                : lineas.stream().map(linea -> linea == null ? null : linea.datos()).toList();
        return new DatosDelPedido(cliente, modalidad, datosDeLineas);
    }
}
