package com.cafearoma.adaptador.salida.persistencia;

import com.cafearoma.dominio.EstadoPedido;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

interface PedidosJpa extends JpaRepository<PedidoEntidad, Long> {

    @Query("""
            SELECT p FROM PedidoEntidad p
            WHERE p.estado IN :estados
            ORDER BY COALESCE(p.pagadoEn, p.registradoEn), p.id""")
    List<PedidoEntidad> listarPorLlegada(Collection<EstadoPedido> estados);

    /** La intercalación de la tabla hace que LIKE no distinga mayúsculas, tildes ni la ñ. LOCATE sí las distingue. */
    @Query("""
            SELECT p FROM PedidoEntidad p
            WHERE p.fecha BETWEEN :desde AND :hasta
              AND p.estado IN :estados
              AND p.cliente LIKE :patron ESCAPE '!'
            ORDER BY p.fecha DESC, p.numero DESC""")
    Page<PedidoEntidad> buscarEnElHistorial(
            LocalDate desde, LocalDate hasta, Collection<EstadoPedido> estados, String patron, Pageable pagina);
}
