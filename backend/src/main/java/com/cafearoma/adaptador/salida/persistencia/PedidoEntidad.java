package com.cafearoma.adaptador.salida.persistencia;

import com.cafearoma.dominio.EstadoPedido;
import com.cafearoma.dominio.Linea;
import com.cafearoma.dominio.Modalidad;
import com.cafearoma.dominio.Pago;
import com.cafearoma.dominio.Pedido;
import jakarta.persistence.CascadeType;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import org.hibernate.annotations.BatchSize;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "pedido")
class PedidoEntidad {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Version
    private Long version;

    private LocalDate fecha;

    private int numero;

    private String cliente;

    @JdbcTypeCode(SqlTypes.VARCHAR)
    private Modalidad modalidad;

    @JdbcTypeCode(SqlTypes.VARCHAR)
    private EstadoPedido estado;

    private long total;

    private Instant registradoEn;

    private Long valorRecibido;

    private Long cambio;

    private Instant pagadoEn;

    /** Las líneas pertenecen al pedido, sin mappedBy, para que cambiarlas también incremente la versión. */
    @OneToMany(cascade = CascadeType.ALL, orphanRemoval = true)
    @JoinColumn(name = "pedido_id", nullable = false, updatable = false)
    @OrderBy("posicion")
    @BatchSize(size = 100)
    private List<LineaEntidad> lineas = new ArrayList<>();

    protected PedidoEntidad() {
    }

    static PedidoEntidad nueva(Pedido pedido) {
        PedidoEntidad entidad = new PedidoEntidad();
        entidad.fecha = pedido.fecha();
        entidad.numero = pedido.numero();
        entidad.registradoEn = pedido.registradoEn();
        entidad.copiarDatos(pedido);
        entidad.reemplazarLineas(pedido.lineas());
        return entidad;
    }

    void actualizar(Pedido pedido) {
        // Un pedido que sigue en espera solo pudo cambiar por una edición. Sus líneas se reemplazan aunque
        // sean iguales, para que toda edición incremente la versión.
        boolean editado = pedido.estado() == EstadoPedido.EN_ESPERA;
        copiarDatos(pedido);
        if (editado) {
            reemplazarLineas(pedido.lineas());
        }
    }

    Pedido aDominio() {
        Pago pago = pagadoEn == null ? null : new Pago(valorRecibido, cambio, pagadoEn);
        return Pedido.reconstruir(id, version, numero, fecha, registradoEn, estado, cliente, modalidad,
                lineas.stream().map(LineaEntidad::aDominio).toList(), total, pago);
    }

    Long getVersion() {
        return version;
    }

    private void copiarDatos(Pedido pedido) {
        cliente = pedido.cliente();
        modalidad = pedido.modalidad();
        estado = pedido.estado();
        total = pedido.total();
        Pago pago = pedido.pago();
        valorRecibido = pago == null ? null : pago.valorRecibido();
        cambio = pago == null ? null : pago.cambio();
        pagadoEn = pago == null ? null : pago.pagadoEn();
    }

    private void reemplazarLineas(List<Linea> nuevas) {
        lineas.clear();
        for (int i = 0; i < nuevas.size(); i++) {
            lineas.add(LineaEntidad.nueva(i + 1, nuevas.get(i)));
        }
    }
}
