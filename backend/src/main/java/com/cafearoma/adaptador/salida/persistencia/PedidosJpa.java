package com.cafearoma.adaptador.salida.persistencia;

import com.cafearoma.dominio.EstadoPedido;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

interface PedidosJpa extends JpaRepository<PedidoEntidad, Long> {

    @Query("""
            SELECT p FROM PedidoEntidad p
            WHERE p.estado IN :estados
            ORDER BY COALESCE(p.pagadoEn, p.registradoEn), p.id""")
    List<PedidoEntidad> listarPorLlegada(Collection<EstadoPedido> estados);
}
