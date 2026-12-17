package com.cafearoma.adaptador.entrada.web;

import java.nio.charset.StandardCharsets;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.provisioning.InMemoryUserDetailsManager;

/** Las dos cuentas del sistema. Sus contraseñas se toman de la configuración en cada arranque. */
@Configuration
class CuentasDeLasEstaciones {

    private static final int MINIMO = 8;
    /** Límite de bcrypt, que cuenta bytes. */
    private static final int MAXIMO = 72;

    @Bean
    PasswordEncoder cifradorDeClaves() {
        return new BCryptPasswordEncoder();
    }

    /** La validación va aquí porque el error de Spring al enlazar propiedades puede mostrar el valor rechazado. */
    @Bean
    UserDetailsService cuentas(
            PasswordEncoder cifrador,
            @Value("${cafe-aroma.cuentas.caja}") String claveDeCaja,
            @Value("${cafe-aroma.cuentas.cocina}") String claveDeCocina) {
        return new InMemoryUserDetailsManager(
                cuenta(Estacion.CAJA, "CAJA_PASSWORD", claveDeCaja, cifrador),
                cuenta(Estacion.COCINA, "COCINA_PASSWORD", claveDeCocina, cifrador));
    }

    private static UserDetails cuenta(Estacion estacion, String variable, String clave, PasswordEncoder cifrador) {
        if (clave.length() < MINIMO || clave.getBytes(StandardCharsets.UTF_8).length > MAXIMO) {
            throw new IllegalStateException(
                    "%s debe tener entre %d y %d caracteres. Corrígela en el archivo .env y vuelve a arrancar"
                            .formatted(variable, MINIMO, MAXIMO));
        }
        return User.withUsername(estacion.name())
                .password(cifrador.encode(clave))
                .roles(estacion.name())
                .build();
    }
}
