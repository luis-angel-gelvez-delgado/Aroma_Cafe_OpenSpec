package com.cafearoma.dominio;

public enum Tamano {
    PEQUENO("pequeño"),
    MEDIANO("mediano"),
    GRANDE("grande");

    private final String descripcion;

    Tamano(String descripcion) {
        this.descripcion = descripcion;
    }

    public String descripcion() {
        return descripcion;
    }
}
