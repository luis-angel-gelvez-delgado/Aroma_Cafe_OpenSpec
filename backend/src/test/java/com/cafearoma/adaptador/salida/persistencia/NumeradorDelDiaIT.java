package com.cafearoma.adaptador.salida.persistencia;

import static org.assertj.core.api.Assertions.assertThat;

import com.cafearoma.PruebaDeIntegracion;
import com.cafearoma.aplicacion.puerto.salida.NumeradorDelDia;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.transaction.support.TransactionTemplate;

class NumeradorDelDiaIT extends PruebaDeIntegracion {

    private static final LocalDate HOY = LocalDate.of(2026, 12, 16);

    @Autowired
    private NumeradorDelDia numerador;

    @Autowired
    private TransactionTemplate transaccion;

    @Test
    void empiezaEnUnoCadaFecha() {
        assertThat(List.of(siguiente(HOY), siguiente(HOY), siguiente(HOY.plusDays(1)), siguiente(HOY)))
                .containsExactly(1, 2, 1, 3);
    }

    @Test
    void unaTransaccionDeshechaNoDejaSaltos() {
        siguiente(HOY);
        transaccion.executeWithoutResult(estado -> {
            assertThat(numerador.siguiente(HOY)).isEqualTo(2);
            estado.setRollbackOnly();
        });

        assertThat(siguiente(HOY)).isEqualTo(2);
    }

    @Test
    void lasSolicitudesSimultaneasRecibenNumerosConsecutivos() throws Exception {
        int solicitudes = 20;
        CountDownLatch salida = new CountDownLatch(1);
        List<Integer> numeros = new ArrayList<>();

        try (ExecutorService hilos = Executors.newFixedThreadPool(solicitudes)) {
            List<Future<Integer>> resultados = IntStream.range(0, solicitudes)
                    .mapToObj(i -> hilos.submit(() -> {
                        salida.await();
                        return siguiente(HOY);
                    }))
                    .toList();
            salida.countDown();
            for (Future<Integer> resultado : resultados) {
                numeros.add(resultado.get());
            }
        }

        assertThat(numeros).containsExactlyInAnyOrderElementsOf(
                IntStream.rangeClosed(1, solicitudes).boxed().toList());
    }

    private int siguiente(LocalDate fecha) {
        return transaccion.execute(estado -> numerador.siguiente(fecha));
    }
}
