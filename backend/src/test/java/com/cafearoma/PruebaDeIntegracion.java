package com.cafearoma;

import java.time.Instant;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.SpringBootTest.WebEnvironment;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.testcontainers.mysql.MySQLContainer;

/**
 * Aplicación completa contra MySQL, con las tablas vacías y el reloj detenido antes de cada prueba. Todas las
 * clases comparten el contenedor y el contexto de Spring.
 */
@SpringBootTest(webEnvironment = WebEnvironment.RANDOM_PORT)
@Import(PruebaDeIntegracion.Configuracion.class)
public abstract class PruebaDeIntegracion {

    /** 10:04 del 16 de diciembre de 2026 en Colombia. */
    protected static final Instant AHORA = Instant.parse("2026-12-16T15:04:05.120Z");

    @ServiceConnection
    private static final MySQLContainer MYSQL = new MySQLContainer("mysql:8.4");

    static {
        // Sin @Container, que lo detendría al terminar cada clase. Testcontainers lo elimina al final.
        MYSQL.start();
    }

    @Autowired
    protected RelojDePrueba reloj;

    @Autowired
    protected JdbcClient jdbc;

    @BeforeEach
    void empezarDeCero() {
        reloj.fijar(AHORA);
        for (String tabla : new String[] {"linea_pedido_adicional", "linea_pedido", "pedido", "contador_diario"}) {
            jdbc.sql("DELETE FROM " + tabla).update();
        }
    }

    @TestConfiguration
    static class Configuracion {

        @Bean
        @Primary
        RelojDePrueba relojDePrueba() {
            return new RelojDePrueba();
        }
    }
}
