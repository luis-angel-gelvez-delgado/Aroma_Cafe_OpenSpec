package com.cafearoma.adaptador.salida.persistencia;

import static org.assertj.core.api.Assertions.assertThat;

import com.cafearoma.PruebaDeIntegracion;
import com.cafearoma.aplicacion.puerto.salida.RepositorioDePedidos;
import com.cafearoma.dominio.Adicional;
import com.cafearoma.dominio.Catalogo;
import com.cafearoma.dominio.DatosDeLinea;
import com.cafearoma.dominio.DatosDelPedido;
import com.cafearoma.dominio.EstadoPedido;
import com.cafearoma.dominio.FiltroDelHistorial;
import com.cafearoma.dominio.Modalidad;
import com.cafearoma.dominio.PaginaDePedidos;
import com.cafearoma.dominio.Pedido;
import com.cafearoma.dominio.Tamano;
import jakarta.persistence.EntityManagerFactory;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.IntStream;
import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.transaction.support.TransactionTemplate;

class HistorialDePedidosIT extends PruebaDeIntegracion {

    private static final LocalDate DIA_16 = LocalDate.of(2026, 12, 16);
    private static final int TAMANO = 20;

    @Autowired
    private RepositorioDePedidos repositorio;

    @Autowired
    private TransactionTemplate transaccion;

    @Autowired
    private EntityManagerFactory fabrica;

    @Test
    void incluyeLosDosExtremosDelRango() {
        for (int dia = 15; dia <= 18; dia++) {
            guardar(dia, 1, "Marta");
        }

        assertThat(buscar(16, 17, null, "").pedidos()).extracting(Pedido::fecha)
                .containsExactly(DIA_16.plusDays(1), DIA_16);
        assertThat(buscar(16, 16, null, "").pedidos()).extracting(Pedido::fecha).containsExactly(DIA_16);
    }

    @Test
    void ordenaPorFechaYNumeroDeMayorAMenor() {
        guardar(17, 1, "c");
        guardar(16, 2, "b");
        guardar(17, 10, "d");
        guardar(16, 1, "a");

        assertThat(clientes(buscar(16, 17, null, ""))).containsExactly("d", "c", "b", "a");
    }

    @Test
    void filtraPorEstado() {
        guardar(16, 1, "en espera");
        cancelar(guardar(16, 2, "cancelado"));

        assertThat(clientes(buscar(16, 16, EstadoPedido.CANCELADO, ""))).containsExactly("cancelado");
        assertThat(clientes(buscar(16, 16, EstadoPedido.EN_ESPERA, ""))).containsExactly("en espera");
        assertThat(clientes(buscar(16, 16, EstadoPedido.PAGADO, ""))).isEmpty();
        assertThat(clientes(buscar(16, 16, null, ""))).containsExactly("cancelado", "en espera");
    }

    @ParameterizedTest
    @CsvSource({
        "jose, Ana José|Joseline",
        "JOSÉ, Ana José|Joseline",
        "munoz, Muñoz",
        "MUÑOZ, Muñoz",
        "a j, Ana José",
        "%, 50% Café",
        "_, a_b",
        "!, ¡Hola!",
        "\\, c\\d",
        "Pedro, ''"
    })
    void buscaElNombreEnCualquierParte(String texto, String esperados) {
        List<String> nombres = List.of("Ana José", "Joseline", "Muñoz", "50% Café", "a_b", "¡Hola!", "c\\d");
        for (int i = 0; i < nombres.size(); i++) {
            guardar(16, i + 1, nombres.get(i));
        }

        assertThat(String.join("|", clientes(buscar(16, 16, null, texto)).reversed())).isEqualTo(esperados);
    }

    @Test
    void combinaTodosLosFiltros() {
        cancelar(guardar(15, 1, "Marta otro día"));
        cancelar(guardar(16, 1, "Marta"));
        guardar(16, 2, "Marta en espera");
        cancelar(guardar(16, 3, "Luz"));

        assertThat(clientes(buscar(16, 17, EstadoPedido.CANCELADO, "marta"))).containsExactly("Marta");
    }

    @Test
    void repartePorPaginasSinRepetirNiOmitir() {
        IntStream.rangeClosed(1, 45).forEach(numero -> guardar(16, numero, "Marta"));

        List<Integer> numeros = new ArrayList<>();
        for (int numero = 1; numero <= 4; numero++) {
            PaginaDePedidos pagina = pagina(numero);
            assertThat(pagina.pedidos()).hasSize(new int[] {20, 20, 5, 0}[numero - 1]);
            assertThat(pagina.pagina()).isEqualTo(numero);
            assertThat(pagina.totalDePaginas()).isEqualTo(3);
            assertThat(pagina.totalDePedidos()).isEqualTo(45);
            pagina.pedidos().forEach(pedido -> numeros.add(pedido.numero()));
        }

        assertThat(numeros).isEqualTo(IntStream.rangeClosed(1, 45).map(i -> 46 - i).boxed().toList());
    }

    @Test
    void sinCoincidenciasDevuelveUnaPaginaVacia() {
        assertThat(pagina(1)).isEqualTo(new PaginaDePedidos(List.of(), 1, 0, 0));
    }

    @Test
    void noHaceUnaConsultaPorPedido() {
        IntStream.rangeClosed(1, 21).forEach(numero -> guardar(16, numero, "Marta"));
        Statistics estadisticas = fabrica.unwrap(SessionFactory.class).getStatistics();
        estadisticas.setStatisticsEnabled(true);
        try {
            estadisticas.clear();

            assertThat(pagina(1).pedidos()).hasSize(20)
                    .allSatisfy(pedido -> assertThat(pedido.lineas().getFirst().adicionales()).hasSize(1));

            // Pedidos, total, líneas y adicionales
            assertThat(estadisticas.getPrepareStatementCount()).isEqualTo(4);
        } finally {
            estadisticas.setStatisticsEnabled(false);
        }
    }

    private PaginaDePedidos pagina(int numero) {
        FiltroDelHistorial filtro = new FiltroDelHistorial(DIA_16, DIA_16, null, null);
        return transaccion.execute(estado -> repositorio.buscarEnElHistorial(filtro, numero, TAMANO));
    }

    private PaginaDePedidos buscar(int desde, int hasta, EstadoPedido estadoBuscado, String cliente) {
        FiltroDelHistorial filtro = new FiltroDelHistorial(
                DIA_16.withDayOfMonth(desde), DIA_16.withDayOfMonth(hasta), estadoBuscado, cliente);
        return transaccion.execute(estado -> repositorio.buscarEnElHistorial(filtro, 1, TAMANO));
    }

    private static List<String> clientes(PaginaDePedidos pagina) {
        return pagina.pedidos().stream().map(Pedido::cliente).toList();
    }

    private Pedido guardar(int dia, int numero, String cliente) {
        Instant hora = Instant.parse("2026-12-%dT15:00:00Z".formatted(dia));
        DatosDeLinea latte = new DatosDeLinea(4, Tamano.GRANDE, List.of(Adicional.SHOT_EXTRA), 1);
        DatosDelPedido datos = new DatosDelPedido(cliente, Modalidad.PARA_LLEVAR, List.of(latte));
        return transaccion.execute(estado -> repositorio.guardar(
                Pedido.registrar(datos, Catalogo.vigente(), hora, fecha -> numero)));
    }

    private void cancelar(Pedido pedido) {
        pedido.cancelar(pedido.version());
        transaccion.executeWithoutResult(estado -> repositorio.guardar(pedido));
    }
}
