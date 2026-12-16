package com.cafearoma.adaptador.salida.persistencia;

import com.cafearoma.aplicacion.puerto.salida.RepositorioDePedidos;
import com.cafearoma.dominio.EstadoPedido;
import com.cafearoma.dominio.Pedido;
import com.cafearoma.dominio.PedidoModificadoException;
import com.cafearoma.dominio.PedidoNoEncontradoException;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import org.springframework.dao.ConcurrencyFailureException;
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
}
