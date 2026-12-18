package com.cafearoma.adaptador.salida.persistencia;

import com.cafearoma.aplicacion.puerto.salida.RepositorioDePedidos;
import com.cafearoma.dominio.EstadoPedido;
import com.cafearoma.dominio.FiltroDelHistorial;
import com.cafearoma.dominio.PaginaDePedidos;
import com.cafearoma.dominio.Pedido;
import com.cafearoma.dominio.PedidoModificadoException;
import com.cafearoma.dominio.PedidoNoEncontradoException;
import java.util.EnumSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import org.springframework.dao.ConcurrencyFailureException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Component;

@Component
class RepositorioDePedidosJpa implements RepositorioDePedidos {

    private final PedidosJpa pedidos;

    RepositorioDePedidosJpa(PedidosJpa pedidos) {
        this.pedidos = pedidos;
    }

    @Override
    public Pedido guardar(Pedido pedido) {
        if (pedido.id() == null) {
            return pedidos.saveAndFlush(PedidoEntidad.nueva(pedido)).aDominio();
        }
        PedidoEntidad entidad = pedidos.findById(pedido.id())
                .orElseThrow(() -> new PedidoNoEncontradoException(pedido.id()));
        if (!pedido.version().equals(entidad.getVersion())) {
            throw new PedidoModificadoException();
        }
        entidad.actualizar(pedido);
        try {
            return pedidos.saveAndFlush(entidad).aDominio();
        } catch (ConcurrencyFailureException e) {
            // Otra transacción se adelantó: falló la versión o MySQL canceló esta por un interbloqueo
            throw new PedidoModificadoException();
        }
    }

    @Override
    public Optional<Pedido> buscar(long id) {
        return pedidos.findById(id).map(PedidoEntidad::aDominio);
    }

    @Override
    public List<Pedido> listarPorLlegada(Set<EstadoPedido> estados) {
        return pedidos.listarPorLlegada(estados).stream().map(PedidoEntidad::aDominio).toList();
    }

    @Override
    public PaginaDePedidos buscarEnElHistorial(FiltroDelHistorial filtro, int pagina, int tamano) {
        Set<EstadoPedido> estados = filtro.estado() == null
                ? EnumSet.allOf(EstadoPedido.class)
                : EnumSet.of(filtro.estado());
        // Spring Data cuenta las páginas desde 0
        Page<PedidoEntidad> encontrados = pedidos.buscarEnElHistorial(filtro.desde(), filtro.hasta(), estados,
                patronQueContiene(filtro.cliente()), PageRequest.of(pagina - 1, tamano));
        return new PaginaDePedidos(encontrados.stream().map(PedidoEntidad::aDominio).toList(), pagina,
                encontrados.getTotalPages(), encontrados.getTotalElements());
    }

    /** Los comodines de LIKE se buscan como texto. */
    private static String patronQueContiene(String texto) {
        return "%" + texto.replaceAll("[!%_]", "!$0") + "%";
    }
}
