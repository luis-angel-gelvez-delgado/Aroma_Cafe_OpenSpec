package com.cafearoma.adaptador.entrada.web;

import com.cafearoma.dominio.Adicional;
import com.cafearoma.dominio.EstadoPedido;
import com.cafearoma.dominio.Linea;
import com.cafearoma.dominio.Modalidad;
import com.cafearoma.dominio.Pago;
import com.cafearoma.dominio.Pedido;
import com.cafearoma.dominio.Tamano;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Set;

record RespuestaDePedido(
        long id,
        int numero,
        LocalDate fecha,
        Instant registradoEn,
        EstadoPedido estado,
        long version,
        String cliente,
        Modalidad modalidad,
        List<RespuestaDeLinea> lineas,
        long total,
        RespuestaDePago pago) {

    record RespuestaDeLinea(
            int productoId,
            String producto,
            Tamano tamano,
            Set<Adicional> adicionales,
            int cantidad,
            long precioUnitario,
            long subtotal) {

        static RespuestaDeLinea de(Linea linea) {
            return new RespuestaDeLinea(linea.productoId(), linea.producto(), linea.tamano(), linea.adicionales(),
                    linea.cantidad(), linea.precioUnitario(), linea.subtotal());
        }
    }

    record RespuestaDePago(long valorRecibido, long cambio, Instant pagadoEn) {

        static RespuestaDePago de(Pago pago) {
            return new RespuestaDePago(pago.valorRecibido(), pago.cambio(), pago.pagadoEn());
        }
    }

    static RespuestaDePedido de(Pedido pedido) {
        return new RespuestaDePedido(
                pedido.id(),
                pedido.numero(),
                pedido.fecha(),
                pedido.registradoEn(),
                pedido.estado(),
                pedido.version(),
                pedido.cliente(),
                pedido.modalidad(),
                pedido.lineas().stream().map(RespuestaDeLinea::de).toList(),
                pedido.total(),
                pedido.pago() == null ? null : RespuestaDePago.de(pedido.pago()));
    }
}
