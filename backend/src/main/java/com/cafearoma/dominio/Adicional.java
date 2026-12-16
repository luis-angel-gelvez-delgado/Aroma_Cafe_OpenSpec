package com.cafearoma.dominio;

public enum Adicional {
    DESLACTOSADA("leche deslactosada"),
    SHOT_EXTRA("shot extra"),
    SIN_AZUCAR("sin azúcar");

    private final String descripcion;

    Adicional(String descripcion) {
        this.descripcion = descripcion;
    }

    public String descripcion() {
        return descripcion;
    }
}
