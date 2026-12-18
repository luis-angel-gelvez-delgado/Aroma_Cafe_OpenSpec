package com.cafearoma.aplicacion.servicio;

import com.cafearoma.aplicacion.puerto.entrada.CambiarEstadoDelPedido;
import com.cafearoma.aplicacion.puerto.entrada.ConsultarPedidos;
import com.cafearoma.aplicacion.puerto.entrada.EditarPedido;
import com.cafearoma.aplicacion.puerto.entrada.PagarPedido;
import com.cafearoma.aplicacion.puerto.entrada.RegistrarPedido;
import com.cafearoma.aplicacion.puerto.salida.NumeradorDelDia;
import com.cafearoma.aplicacion.puerto.salida.RepositorioDePedidos;
import com.cafearoma.dominio.Catalogo;
import com.cafearoma.dominio.DatosDelPedido;
import com.cafearoma.dominio.DatosInvalidosException;
import com.cafearoma.dominio.EstadoPedido;
import com.cafearoma.dominio.FiltroDelHistorial;
import com.cafearoma.dominio.PaginaDePedidos;
import com.cafearoma.dominio.Pedido;
import com.cafearoma.dominio.PedidoNoEncontradoException;
import java.time.Clock;
import java.util.List;
import java.util.Set;
import java.util.function.Consumer;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
class ServicioDePedidos
        implements RegistrarPedido, ConsultarPedidos, EditarPedido, PagarPedido, CambiarEstadoDelPedido {

    private static final int PEDIDOS_POR_PAGINA = 20;
    /** Impide que la posición del primer pedido supere el límite de un entero. */
    private static final int PAGINA_MAXIMA = 1_000_000;

    private final RepositorioDePedidos repositorio;
    private final NumeradorDelDia numerador;
    private final Catalogo catalogo;
    private final Clock reloj;

    ServicioDePedidos(RepositorioDePedidos repositorio, NumeradorDelDia numerador, Catalogo catalogo, Clock reloj) {
        this.repositorio = repositorio;
        this.numerador = numerador;
        this.catalogo = catalogo;
        this.reloj = reloj;
    }

    @Override
    public Pedido registrar(DatosDelPedido datos) {
        return repositorio.guardar(Pedido.registrar(datos, catalogo, reloj.instant(), numerador::siguiente));
    }

    @Override
    @Transactional(readOnly = true)
    public Pedido consultar(long id) {
        return buscar(id);
    }

    @Override
    @Transactional(readOnly = true)
    public List<Pedido> listarActivos(List<EstadoPedido> estados) {
        if (estados.isEmpty() || !estados.stream().allMatch(estado -> estado != null && estado.esActivo())) {
            throw new DatosInvalidosException("Indica uno o más estados activos: "
                    + "EN_ESPERA, PAGADO, EN_PREPARACION o LISTO_PARA_RECOGER");
        }
        return repositorio.listarPorLlegada(Set.copyOf(estados));
    }

    @Override
    @Transactional(readOnly = true)
    public PaginaDePedidos historial(FiltroDelHistorial filtro, int pagina) {
        if (pagina < 1 || pagina > PAGINA_MAXIMA) {
            throw new DatosInvalidosException("La página debe estar entre 1 y " + PAGINA_MAXIMA);
        }
        return repositorio.buscarEnElHistorial(filtro, pagina, PEDIDOS_POR_PAGINA);
    }

    @Override
    public Pedido editar(long id, Long version, DatosDelPedido datos) {
        return modificar(id, pedido -> pedido.editar(version, datos, catalogo));
    }

    @Override
    public Pedido pagar(long id, Long version, Long valorRecibido) {
        return modificar(id, pedido -> pedido.pagar(version, valorRecibido, reloj.instant()));
    }

    @Override
    public Pedido cancelar(long id, Long version) {
        return modificar(id, pedido -> pedido.cancelar(version));
    }

    @Override
    public Pedido empezar(long id, Long version) {
        return modificar(id, pedido -> pedido.empezar(version));
    }

    @Override
    public Pedido marcarListo(long id, Long version) {
        return modificar(id, pedido -> pedido.marcarListo(version));
    }

    @Override
    public Pedido entregar(long id, Long version) {
        return modificar(id, pedido -> pedido.entregar(version));
    }

    private Pedido modificar(long id, Consumer<Pedido> cambio) {
        Pedido pedido = buscar(id);
        cambio.accept(pedido);
        return repositorio.guardar(pedido);
    }

    private Pedido buscar(long id) {
        return repositorio.buscar(id).orElseThrow(() -> new PedidoNoEncontradoException(id));
    }
}
