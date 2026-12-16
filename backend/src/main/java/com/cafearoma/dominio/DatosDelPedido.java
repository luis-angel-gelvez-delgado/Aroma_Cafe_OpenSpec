package com.cafearoma.dominio;

import java.util.List;

/** Pedido solicitado, sin validar: cualquier dato puede faltar. */
public record DatosDelPedido(String cliente, Modalidad modalidad, List<DatosDeLinea> lineas) {
}
