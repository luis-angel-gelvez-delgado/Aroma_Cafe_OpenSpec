package com.cafearoma.adaptador.entrada.web;

import com.cafearoma.dominio.Adicional;
import com.cafearoma.dominio.Categoria;
import com.cafearoma.dominio.Producto;
import com.cafearoma.dominio.Tamano;
import java.util.List;

record RespuestaDeProducto(
        int id,
        String nombre,
        Categoria categoria,
        long precioBase,
        List<OpcionDeTamano> tamanos,
        List<OpcionDeAdicional> adicionales) {

    record OpcionDeTamano(Tamano tamano, long recargo) {
    }

    record OpcionDeAdicional(Adicional adicional, long recargo) {
    }

    static RespuestaDeProducto de(Producto producto) {
        Categoria categoria = producto.categoria();
        return new RespuestaDeProducto(
                producto.id(),
                producto.nombre(),
                categoria,
                producto.precioBase(),
                categoria.recargosPorTamano().entrySet().stream()
                        .map(opcion -> new OpcionDeTamano(opcion.getKey(), opcion.getValue()))
                        .toList(),
                categoria.recargosPorAdicional().entrySet().stream()
                        .map(opcion -> new OpcionDeAdicional(opcion.getKey(), opcion.getValue()))
                        .toList());
    }
}
