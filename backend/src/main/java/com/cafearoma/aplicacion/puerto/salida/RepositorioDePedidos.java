package com.cafearoma.aplicacion.puerto.salida;

import com.cafearoma.dominio.EstadoPedido;
import com.cafearoma.dominio.FiltroDelHistorial;
import com.cafearoma.dominio.PaginaDePedidos;
import com.cafearoma.dominio.Pedido;
import java.util.List;
import java.util.Optional;
import java.util.Set;

/** Se usa dentro de una transacción. */
public interface RepositorioDePedidos {

    /**
     * Guarda un pedido nuevo o modificado y lo devuelve con su identificador y su versión nueva.
     *
     * @throws com.cafearoma.dominio.PedidoModificadoException si otra acción lo cambió desde que se consultó
     */
    Pedido guardar(Pedido pedido);

    Optional<Pedido> buscar(long id);

    /** Del más antiguo al más reciente, por hora de pago o, si no se han pagado, de registro. */
    List<Pedido> listarPorLlegada(Set<EstadoPedido> estados);

    /**
     * Del más reciente al más antiguo, por fecha y número. El nombre del cliente se busca sin distinguir
     * mayúsculas, tildes ni la ñ.
     *
     * @param pagina empieza en 1
     */
    PaginaDePedidos buscarEnElHistorial(FiltroDelHistorial filtro, int pagina, int tamano);
}
