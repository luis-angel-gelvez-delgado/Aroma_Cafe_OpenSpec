package com.cafearoma.adaptador.salida.persistencia;

import com.cafearoma.dominio.Adicional;
import com.cafearoma.dominio.Linea;
import com.cafearoma.dominio.Tamano;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.Table;
import java.util.HashSet;
import java.util.Set;
import org.hibernate.annotations.BatchSize;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "linea_pedido")
class LineaEntidad {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private int posicion;

    private int productoId;

    private String nombreProducto;

    @JdbcTypeCode(SqlTypes.VARCHAR)
    private Tamano tamano;

    @ElementCollection
    @CollectionTable(name = "linea_pedido_adicional", joinColumns = @JoinColumn(name = "linea_id"))
    @Column(name = "adicional")
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @BatchSize(size = 100)
    private Set<Adicional> adicionales = new HashSet<>();

    private int cantidad;

    private long precioUnitario;

    protected LineaEntidad() {
    }

    static LineaEntidad nueva(int posicion, Linea linea) {
        LineaEntidad entidad = new LineaEntidad();
        entidad.posicion = posicion;
        entidad.productoId = linea.productoId();
        entidad.nombreProducto = linea.producto();
        entidad.tamano = linea.tamano();
        entidad.adicionales.addAll(linea.adicionales());
        entidad.cantidad = linea.cantidad();
        entidad.precioUnitario = linea.precioUnitario();
        return entidad;
    }

    Linea aDominio() {
        return new Linea(productoId, nombreProducto, tamano, adicionales, cantidad, precioUnitario);
    }
}
