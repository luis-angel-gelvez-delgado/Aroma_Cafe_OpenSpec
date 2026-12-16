package com.cafearoma.dominio;

/** Lo que se puede hacer con un pedido registrado: desde qué estado y a cuál lo lleva. */
public enum Accion {
    EDITAR("editar", EstadoPedido.EN_ESPERA, EstadoPedido.EN_ESPERA),
    PAGAR("pagar", EstadoPedido.EN_ESPERA, EstadoPedido.PAGADO),
    CANCELAR("cancelar", EstadoPedido.EN_ESPERA, EstadoPedido.CANCELADO),
    EMPEZAR("empezar", EstadoPedido.PAGADO, EstadoPedido.EN_PREPARACION),
    MARCAR_LISTO("marcar como listo", EstadoPedido.EN_PREPARACION, EstadoPedido.LISTO_PARA_RECOGER),
    ENTREGAR("entregar", EstadoPedido.LISTO_PARA_RECOGER, EstadoPedido.ENTREGADO);

    private final String descripcion;
    private final EstadoPedido origen;
    private final EstadoPedido destino;

    Accion(String descripcion, EstadoPedido origen, EstadoPedido destino) {
        this.descripcion = descripcion;
        this.origen = origen;
        this.destino = destino;
    }

    public String descripcion() {
        return descripcion;
    }

    public EstadoPedido origen() {
        return origen;
    }

    public EstadoPedido destino() {
        return destino;
    }
}
