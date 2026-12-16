package com.cafearoma.adaptador.salida.persistencia;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatExceptionOfType;

import com.cafearoma.PruebaDeIntegracion;
import com.cafearoma.aplicacion.puerto.salida.RepositorioDePedidos;
import com.cafearoma.dominio.Adicional;
import com.cafearoma.dominio.Catalogo;
import com.cafearoma.dominio.DatosDeLinea;
import com.cafearoma.dominio.DatosDelPedido;
import com.cafearoma.dominio.Linea;
import com.cafearoma.dominio.Modalidad;
import com.cafearoma.dominio.Pedido;
import com.cafearoma.dominio.PedidoModificadoException;
import com.cafearoma.dominio.Tamano;
import java.util.List;
import java.util.function.Consumer;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.transaction.support.TransactionTemplate;

class RepositorioDePedidosIT extends PruebaDeIntegracion {

    private static final Catalogo CATALOGO = Catalogo.vigente();
    private static final DatosDeLinea LATTE = new DatosDeLinea(
            4, Tamano.GRANDE, List.of(Adicional.DESLACTOSADA, Adicional.SHOT_EXTRA), 1);
    private static final DatosDeLinea ESPRESSO = new DatosDeLinea(1, Tamano.GRANDE, List.of(), 1);
    private static final DatosDeLinea TE_HELADO = new DatosDeLinea(7, Tamano.MEDIANO, List.of(), 1);
    private static final DatosDeLinea CROISSANTS = new DatosDeLinea(8, null, List.of(), 3);

    @Autowired
    private RepositorioDePedidos repositorio;

    @Autowired
    private TransactionTemplate transaccion;

    @Test
    void recuperaElPedidoComoSeGuardo() {
        Pedido nuevo = pedido(LATTE, CROISSANTS);

        Pedido guardado = transaccion.execute(estado -> repositorio.guardar(nuevo));

        assertThat(guardado.id()).isPositive();
        assertThat(guardado.version()).isZero();
        assertThat(guardado).usingRecursiveComparison().ignoringFields("id", "version").isEqualTo(nuevo);
        assertThat(buscar(guardado)).usingRecursiveComparison().isEqualTo(guardado);
    }

    @Test
    void guardaLosEnumsPorNombreLasHorasEnUtcYLaFechaDeColombia() {
        Pedido guardado = transaccion.execute(estado -> repositorio.guardar(pedido(LATTE)));
        modificar(guardado, pedido -> pedido.pagar(0L, 20000L, AHORA.plusSeconds(60)));

        // Como texto, para ver lo que hay en la tabla sin que el controlador lo convierta
        assertThat(jdbc.sql("SELECT CONCAT_WS('|', estado, fecha, registrado_en, pagado_en) FROM pedido")
                .query(String.class).single())
                .isEqualTo("PAGADO|2026-12-16|2026-12-16 15:04:05.120000|2026-12-16 15:05:05.120000");
    }

    @Test
    void cambiarSoloLasLineasIncrementaLaVersion() {
        Pedido guardado = transaccion.execute(estado -> repositorio.guardar(pedido(ESPRESSO)));

        // El espresso grande y el té helado mediano cuestan 7000: la fila del pedido no cambia
        Pedido editado = modificar(guardado, pedido -> pedido.editar(0L, datos(TE_HELADO), CATALOGO));

        assertThat(editado.total()).isEqualTo(guardado.total());
        assertThat(editado.version()).isEqualTo(1);
        assertThat(buscar(guardado)).usingRecursiveComparison().isEqualTo(editado);
        assertThat(buscar(guardado).lineas()).extracting(Linea::producto).containsExactly("Té Helado");
        assertThat(contar("linea_pedido")).isEqualTo(1);
    }

    @Test
    void unaEdicionSinCambiosTambienIncrementaLaVersion() {
        Pedido guardado = transaccion.execute(estado -> repositorio.guardar(pedido(LATTE)));

        Pedido editado = modificar(guardado, pedido -> pedido.editar(0L, datos(LATTE), CATALOGO));

        assertThat(editado.version()).isEqualTo(1);
        assertThat(contar("linea_pedido_adicional")).isEqualTo(2);
    }

    @Test
    void cadaCambioDeEstadoIncrementaLaVersionEnUno() {
        Pedido guardado = transaccion.execute(estado -> repositorio.guardar(pedido(LATTE)));

        Pedido pagado = modificar(guardado, pedido -> pedido.pagar(0L, 20000L, AHORA));
        Pedido empezado = modificar(guardado, pedido -> pedido.empezar(1L));

        assertThat(pagado.version()).isEqualTo(1);
        assertThat(empezado.version()).isEqualTo(2);
        assertThat(buscar(guardado)).usingRecursiveComparison().isEqualTo(empezado);
    }

    @Test
    void rechazaUnaVersionDesactualizada() {
        Pedido guardado = transaccion.execute(estado -> repositorio.guardar(pedido(LATTE)));
        Pedido desactualizado = buscar(guardado);
        Pedido editado = modificar(guardado, pedido -> pedido.editar(0L, datos(CROISSANTS), CATALOGO));
        desactualizado.cancelar(0L);

        assertThatExceptionOfType(PedidoModificadoException.class)
                .isThrownBy(() -> transaccion.execute(estado -> repositorio.guardar(desactualizado)));
        assertThat(buscar(guardado)).usingRecursiveComparison().isEqualTo(editado);
    }

    @Test
    void rechazaElCambioSiOtraTransaccionSeAdelanta() {
        Pedido guardado = transaccion.execute(estado -> repositorio.guardar(pedido(LATTE)));

        assertThatExceptionOfType(PedidoModificadoException.class)
                .isThrownBy(() -> transaccion.execute(estado -> {
                    Pedido pedido = repositorio.buscar(guardado.id()).orElseThrow();
                    // Otra conexión cambia el pedido después de que esta transacción lo leyó
                    enOtroHilo(() -> jdbc.sql("UPDATE pedido SET version = version + 1").update());
                    pedido.cancelar(0L);
                    return repositorio.guardar(pedido);
                }));
    }

    @Test
    void losPreciosGuardadosNoDependenDelCatalogo() {
        Pedido guardado = transaccion.execute(estado -> repositorio.guardar(pedido(LATTE)));
        jdbc.sql("UPDATE linea_pedido SET nombre_producto = 'Latte Clásico', precio_unitario = 9000").update();
        jdbc.sql("UPDATE pedido SET total = 9000").update();

        Pedido recuperado = buscar(guardado);

        assertThat(recuperado.lineas()).singleElement()
                .returns("Latte Clásico", Linea::producto)
                .returns(9000L, Linea::precioUnitario);
        assertThat(recuperado.total()).isEqualTo(9000);
    }

    private Pedido modificar(Pedido pedido, Consumer<Pedido> cambio) {
        return transaccion.execute(estado -> {
            Pedido actual = repositorio.buscar(pedido.id()).orElseThrow();
            cambio.accept(actual);
            return repositorio.guardar(actual);
        });
    }

    private Pedido buscar(Pedido pedido) {
        return transaccion.execute(estado -> repositorio.buscar(pedido.id()).orElseThrow());
    }

    private int contar(String tabla) {
        return jdbc.sql("SELECT COUNT(*) FROM " + tabla).query(Integer.class).single();
    }

    private static void enOtroHilo(Runnable accion) {
        Thread hilo = new Thread(accion);
        hilo.start();
        try {
            hilo.join();
        } catch (InterruptedException e) {
            throw new IllegalStateException(e);
        }
    }

    private static Pedido pedido(DatosDeLinea... lineas) {
        return Pedido.registrar(datos(lineas), CATALOGO, AHORA, fecha -> 7);
    }

    private static DatosDelPedido datos(DatosDeLinea... lineas) {
        return new DatosDelPedido("Marta Ñáñez ☕", Modalidad.PARA_LLEVAR, List.of(lineas));
    }
}
