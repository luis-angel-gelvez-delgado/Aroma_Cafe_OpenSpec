package com.cafearoma.dominio;

import java.util.List;

/** Línea solicitada, sin validar: cualquier dato puede faltar. */
public record DatosDeLinea(Integer productoId, Tamano tamano, List<Adicional> adicionales, Integer cantidad) {
}
