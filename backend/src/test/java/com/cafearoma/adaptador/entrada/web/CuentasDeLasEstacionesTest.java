package com.cafearoma.adaptador.entrada.web;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.io.PrintWriter;
import java.io.StringWriter;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.boot.env.YamlPropertySourceLoader;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.context.ApplicationContext;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.core.io.FileSystemResource;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.crypto.password.PasswordEncoder;

/**
 * Usa el application.yml de la aplicación sin importar .env. Así se comprueban también los nombres de las variables
 * y lo que pasa cuando no existen.
 */
class CuentasDeLasEstacionesTest {

    private static final String CAJA = "CAJA_PASSWORD";
    private static final String COCINA = "COCINA_PASSWORD";
    private static final String CLAVE_VALIDA = "a".repeat(8);

    private final ApplicationContextRunner aplicacion = new ApplicationContextRunner()
            .withInitializer(CuentasDeLasEstacionesTest::conLaConfiguracionReal)
            .withUserConfiguration(CuentasDeLasEstaciones.class);

    @Test
    void admiteDesdeOchoHastaSetentaYDosCaracteres() {
        String larga = "b".repeat(72);

        aplicacion.withPropertyValues(CAJA + "=" + CLAVE_VALIDA, COCINA + "=" + larga).run(contexto -> {
            assertThat(contexto).hasNotFailed();
            assertThat(entra(contexto, Estacion.CAJA, CLAVE_VALIDA)).isTrue();
            assertThat(entra(contexto, Estacion.COCINA, larga)).isTrue();
            assertThat(entra(contexto, Estacion.COCINA, CLAVE_VALIDA)).isFalse();
        });
    }

    @Test
    void alReiniciarConOtraContrasenaLaAnteriorYaNoSirve() {
        ApplicationContextRunner conCocina = aplicacion.withPropertyValues(COCINA + "=" + CLAVE_VALIDA);

        conCocina.withPropertyValues(CAJA + "=clave-anterior").run(contexto ->
                assertThat(entra(contexto, Estacion.CAJA, "clave-anterior")).isTrue());
        conCocina.withPropertyValues(CAJA + "=clave-nueva").run(contexto -> {
            assertThat(entra(contexto, Estacion.CAJA, "clave-nueva")).isTrue();
            assertThat(entra(contexto, Estacion.CAJA, "clave-anterior")).isFalse();
        });
    }

    @ParameterizedTest(name = "{0}: {2}")
    @MethodSource("contrasenasInvalidas")
    void unaContrasenaInvalidaImpideArrancarSinMostrarla(String variable, String otra, String caso, String clave) {
        ApplicationContextRunner conLaOtra = aplicacion.withPropertyValues(otra + "=" + CLAVE_VALIDA);

        (clave == null ? conLaOtra : conLaOtra.withPropertyValues(variable + "=" + clave)).run(contexto -> {
            assertThat(contexto).hasFailed();
            String traza = traza(contexto.getStartupFailure());
            assertThat(traza).contains(variable + " debe tener entre 8 y 72 caracteres");
            if (clave != null && !clave.isEmpty()) {
                assertThat(traza).doesNotContain(clave);
            }
        });
    }

    static Stream<Arguments> contrasenasInvalidas() {
        return Stream.of(new String[] {CAJA, COCINA}, new String[] {COCINA, CAJA}).flatMap(variables -> Stream.of(
                Arguments.of(variables[0], variables[1], "ausente", null),
                Arguments.of(variables[0], variables[1], "vacía", ""),
                Arguments.of(variables[0], variables[1], "7 caracteres", "corta-7"),
                Arguments.of(variables[0], variables[1], "73 caracteres", "z".repeat(73)),
                Arguments.of(variables[0], variables[1], "72 caracteres que ocupan 144 bytes", "ñ".repeat(72))));
    }

    private static boolean entra(ApplicationContext contexto, Estacion estacion, String clave) {
        String cifrada = contexto.getBean(UserDetailsService.class).loadUserByUsername(estacion.name()).getPassword();
        return contexto.getBean(PasswordEncoder.class).matches(clave, cifrada);
    }

    private static void conLaConfiguracionReal(ConfigurableApplicationContext contexto) {
        try {
            new YamlPropertySourceLoader()
                    .load("aplicacion", new FileSystemResource("src/main/resources/application.yml"))
                    .forEach(contexto.getEnvironment().getPropertySources()::addLast);
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
    }

    private static String traza(Throwable error) {
        StringWriter texto = new StringWriter();
        error.printStackTrace(new PrintWriter(texto));
        return texto.toString();
    }
}
