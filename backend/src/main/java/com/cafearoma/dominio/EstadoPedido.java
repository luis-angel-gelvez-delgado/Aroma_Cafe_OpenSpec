package com.cafearoma.dominio;

public enum EstadoPedido {
    EN_ESPERA("en espera", true),
    PAGADO("pagado", true),
    EN_PREPARACION("en preparación", true),
    LISTO_PARA_RECOGER("listo para recoger", true),
    ENTREGADO("entregado", false),
    CANCELADO("cancelado", false);

    private final String descripcion;
    private final boolean activo;

    EstadoPedido(String descripcion, boolean activo) {
        this.descripcion = descripcion;
        this.activo = activo;
    }

    public String descripcion() {
        return descripcion;
    }

    /** Un pedido activo todavía necesita que alguien lo atienda. */
    public boolean esActivo() {
        return activo;
    }
}
