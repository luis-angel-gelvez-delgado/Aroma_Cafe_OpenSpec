package com.cafearoma.dominio;

import java.util.Collections;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Producto pedido, con el nombre y el precio que tenía al registrarlo.
 *
 * @param tamano {@code null} en los productos que no tienen tamaños
 */
public record Linea(
        int productoId,
        String producto,
        Tamano tamano,
        Set<Adicional> adicionales,
        int cantidad,
        long precioUnitario) {

    private static final int CANTIDAD_MAXIMA = 99;

    public Linea {
        Set<Adicional> enOrden = EnumSet.noneOf(Adicional.class);
        enOrden.addAll(adicionales);
        adicionales = Collections.unmodifiableSet(enOrden);
    }

    static Linea crear(DatosDeLinea datos, Catalogo catalogo) {
        if (datos == null) {
            throw new DatosInvalidosException("faltan los datos del producto");
        }
        if (datos.productoId() == null) {
            throw new DatosInvalidosException("falta el producto");
        }
        Producto producto = catalogo.buscar(datos.productoId()).orElseThrow(
                () -> new DatosInvalidosException("no existe el producto " + datos.productoId()));
        List<Adicional> adicionales = datos.adicionales() == null ? List.of() : datos.adicionales();
        long precioUnitario = producto.precioBase()
                + recargoDelTamano(producto, datos.tamano())
                + recargoDeLosAdicionales(producto, adicionales);
        return new Linea(producto.id(), producto.nombre(), datos.tamano(), Set.copyOf(adicionales),
                cantidadValida(datos.cantidad()), precioUnitario);
    }

    public long subtotal() {
        return precioUnitario * cantidad;
    }

    private static long recargoDelTamano(Producto producto, Tamano tamano) {
        Map<Tamano, Long> recargos = producto.categoria().recargosPorTamano();
        if (recargos.isEmpty()) {
            if (tamano != null) {
                throw new DatosInvalidosException(producto.nombre() + " no tiene tamaños");
            }
            return 0;
        }
        if (tamano == null) {
            throw new DatosInvalidosException("falta el tamaño de " + producto.nombre());
        }
        if (!recargos.containsKey(tamano)) {
            throw new DatosInvalidosException(
                    "%s no está disponible en tamaño %s".formatted(producto.nombre(), tamano.descripcion()));
        }
        return recargos.get(tamano);
    }

    private static long recargoDeLosAdicionales(Producto producto, List<Adicional> adicionales) {
        Map<Adicional, Long> recargos = producto.categoria().recargosPorAdicional();
        Set<Adicional> vistos = EnumSet.noneOf(Adicional.class);
        long recargo = 0;
        for (Adicional adicional : adicionales) {
            if (adicional == null) {
                throw new DatosInvalidosException("hay un adicional vacío");
            }
            if (!recargos.containsKey(adicional)) {
                throw new DatosInvalidosException(
                        "%s no admite el adicional %s".formatted(producto.nombre(), adicional.descripcion()));
            }
            if (!vistos.add(adicional)) {
                throw new DatosInvalidosException("el adicional %s está repetido".formatted(adicional.descripcion()));
            }
            recargo += recargos.get(adicional);
        }
        return recargo;
    }

    private static int cantidadValida(Integer cantidad) {
        if (cantidad == null || cantidad < 1 || cantidad > CANTIDAD_MAXIMA) {
            throw new DatosInvalidosException("la cantidad debe ser un entero de 1 a " + CANTIDAD_MAXIMA);
        }
        return cantidad;
    }
}
