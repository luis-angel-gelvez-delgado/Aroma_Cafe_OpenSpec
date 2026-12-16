package com.cafearoma.configuracion;

import com.cafearoma.dominio.Catalogo;
import java.time.Clock;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
class ConfiguracionDelNegocio {

    @Bean
    Clock reloj() {
        return Clock.systemUTC();
    }

    @Bean
    Catalogo catalogo() {
        return Catalogo.vigente();
    }
}
