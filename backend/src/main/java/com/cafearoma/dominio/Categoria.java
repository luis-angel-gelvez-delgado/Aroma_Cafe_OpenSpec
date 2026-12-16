package com.cafearoma.dominio;

import java.util.Collections;
import java.util.EnumMap;
import java.util.Map;

/** Define qué tamaños y adicionales admiten sus productos y el recargo de cada uno, en pesos. */
public enum Categoria {
    BEBIDA_CALIENTE(
            Map.of(Tamano.PEQUENO, 0L, Tamano.MEDIANO, 1500L, Tamano.GRANDE, 3000L),
            Map.of(Adicional.DESLACTOSADA, 1000L, Adicional.SHOT_EXTRA, 2000L, Adicional.SIN_AZUCAR, 0L)),
    BEBIDA_FRIA(
            Map.of(Tamano.MEDIANO, 0L, Tamano.GRANDE, 1500L),
            Map.of(Adicional.DESLACTOSADA, 1000L, Adicional.SHOT_EXTRA, 2000L)),
    PANADERIA(Map.of(), Map.of());

    private final Map<Tamano, Long> recargosPorTamano;
    private final Map<Adicional, Long> recargosPorAdicional;

    Categoria(Map<Tamano, Long> recargosPorTamano, Map<Adicional, Long> recargosPorAdicional) {
        this.recargosPorTamano = enOrden(Tamano.class, recargosPorTamano);
        this.recargosPorAdicional = enOrden(Adicional.class, recargosPorAdicional);
    }

    public Map<Tamano, Long> recargosPorTamano() {
        return recargosPorTamano;
    }

    public Map<Adicional, Long> recargosPorAdicional() {
        return recargosPorAdicional;
    }

    private static <K extends Enum<K>> Map<K, Long> enOrden(Class<K> tipo, Map<K, Long> recargos) {
        Map<K, Long> ordenados = new EnumMap<>(tipo);
        ordenados.putAll(recargos);
        return Collections.unmodifiableMap(ordenados);
    }
}
