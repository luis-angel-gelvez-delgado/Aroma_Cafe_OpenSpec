package com.cafearoma;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.IOException;
import java.net.ServerSocket;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.ArrayList;
import java.util.List;
import org.flywaydb.core.api.FlywayException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.context.ConfigurableApplicationContext;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.mysql.MySQLContainer;

/** Arranca la aplicación completa. Cada prueba usa su propia base de datos dentro del contenedor. */
@Testcontainers
class ArranqueIT {

    private static final String MIGRACIONES_VALIDAS = "classpath:db/prueba/valida";
    private static final String MIGRACION_CON_ERROR = "classpath:db/prueba/con-error";

    @Container
    private static final MySQLContainer MYSQL = new MySQLContainer("mysql:8.4").withUsername("root");

    @Test
    void aplicaEnOrdenLasMigracionesPendientes() throws SQLException {
        String url = urlDe("pendientes");

        try (var contexto = arrancar(url, MYSQL.getPassword(), MIGRACIONES_VALIDAS)) {
            assertThat(contexto.isRunning()).isTrue();
            assertThat(consultar(url,
                    "SELECT version, success FROM flyway_schema_history ORDER BY installed_rank"))
                    .containsExactly("1|1", "2|1");
            assertThat(consultar(url, "SHOW COLUMNS FROM prueba"))
                    .extracting(columna -> columna.split("\\|")[0])
                    .containsExactly("id", "nombre");
        }
    }

    @Test
    void unSegundoArranqueNoCambiaElEsquema() throws SQLException {
        String url = urlDe("al_dia");
        arrancar(url, MYSQL.getPassword(), MIGRACIONES_VALIDAS).close();
        List<String> antes = esquemaEHistorial(url, "al_dia");

        try (var contexto = arrancar(url, MYSQL.getPassword(), MIGRACIONES_VALIDAS)) {
            assertThat(contexto.isRunning()).isTrue();
            assertThat(esquemaEHistorial(url, "al_dia")).isNotEmpty().isEqualTo(antes);
        }
    }

    @Test
    void unaMigracionConErrorImpideArrancar() {
        String url = urlDe("con_error");

        assertThatThrownBy(() -> arrancar(url, MYSQL.getPassword(), MIGRACION_CON_ERROR))
                .hasStackTraceContaining("tabla_que_no_existe")
                .satisfies(error -> assertThat(causas(error)).hasAtLeastOneElementOfType(FlywayException.class));
    }

    @Test
    void unaBaseDeDatosDetenidaImpideArrancar() throws IOException {
        String url = "jdbc:mysql://127.0.0.1:" + puertoLibre() + "/cafe_aroma";

        assertThatThrownBy(() -> arrancar(url, MYSQL.getPassword(), MIGRACIONES_VALIDAS))
                .hasStackTraceContaining("Communications link failure");
    }

    @Test
    void unasCredencialesInvalidasImpidenArrancar() {
        assertThatThrownBy(() -> arrancar(urlDe("credenciales"), "clave-incorrecta", MIGRACIONES_VALIDAS))
                .hasStackTraceContaining("Access denied");
    }

    @Test
    @ExtendWith(OutputCaptureExtension.class)
    void unaContrasenaInvalidaImpideArrancarSinMostrarla(CapturedOutput salida) {
        assertThatThrownBy(() -> arrancar(urlDe("cuentas"), MYSQL.getPassword(), MIGRACIONES_VALIDAS,
                "--cafe-aroma.cuentas.caja=corta-7"))
                .hasStackTraceContaining("CAJA_PASSWORD debe tener entre 8 y 72 caracteres");

        assertThat(salida).contains("CAJA_PASSWORD debe tener entre 8 y 72 caracteres").doesNotContain("corta-7");
    }

    private static ConfigurableApplicationContext arrancar(
            String url, String clave, String migraciones, String... otros) {
        List<String> argumentos = new ArrayList<>(List.of(
                "--server.port=0",
                "--spring.datasource.url=" + url,
                "--spring.datasource.username=" + MYSQL.getUsername(),
                "--spring.datasource.password=" + clave,
                // Las migraciones de prueba no crean las tablas de las entidades
                "--spring.jpa.hibernate.ddl-auto=none",
                "--spring.flyway.locations=" + migraciones));
        argumentos.addAll(List.of(otros));
        return SpringApplication.run(CafeAromaApplication.class, argumentos.toArray(String[]::new));
    }

    private static String urlDe(String baseDeDatos) {
        return "jdbc:mysql://" + MYSQL.getHost() + ":" + MYSQL.getMappedPort(MySQLContainer.MYSQL_PORT)
                + "/" + baseDeDatos + "?createDatabaseIfNotExist=true";
    }

    private static List<String> esquemaEHistorial(String url, String baseDeDatos) throws SQLException {
        List<String> resultado = new ArrayList<>(consultar(url, """
                SELECT table_name, column_name, ordinal_position, column_type, is_nullable
                FROM information_schema.columns WHERE table_schema = '%s'
                ORDER BY table_name, ordinal_position""".formatted(baseDeDatos)));
        resultado.addAll(consultar(url, "SELECT * FROM flyway_schema_history ORDER BY installed_rank"));
        return resultado;
    }

    private static List<String> consultar(String url, String sql) throws SQLException {
        try (Connection conexion = DriverManager.getConnection(url, MYSQL.getUsername(), MYSQL.getPassword());
                Statement sentencia = conexion.createStatement();
                ResultSet filas = sentencia.executeQuery(sql)) {
            List<String> resultado = new ArrayList<>();
            while (filas.next()) {
                List<String> valores = new ArrayList<>();
                for (int i = 1; i <= filas.getMetaData().getColumnCount(); i++) {
                    valores.add(filas.getString(i));
                }
                resultado.add(String.join("|", valores));
            }
            return resultado;
        }
    }

    private static List<Throwable> causas(Throwable error) {
        List<Throwable> causas = new ArrayList<>();
        for (Throwable causa = error; causa != null; causa = causa.getCause()) {
            causas.add(causa);
        }
        return causas;
    }

    private static int puertoLibre() throws IOException {
        try (ServerSocket socket = new ServerSocket(0)) {
            return socket.getLocalPort();
        }
    }
}
