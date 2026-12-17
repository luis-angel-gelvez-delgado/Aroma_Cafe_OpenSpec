package com.cafearoma.adaptador.entrada.web;

import static org.springframework.http.HttpMethod.DELETE;
import static org.springframework.http.HttpMethod.GET;
import static org.springframework.http.HttpMethod.POST;
import static org.springframework.http.HttpMethod.PUT;

import jakarta.servlet.DispatcherType;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.RequestCacheConfigurer;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.AuthenticationSuccessHandler;
import org.springframework.security.web.authentication.logout.HttpStatusReturningLogoutSuccessHandler;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.security.web.csrf.CsrfTokenRepository;
import org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher;
import org.springframework.security.web.session.HttpSessionEventPublisher;
import org.springframework.web.servlet.HandlerExceptionResolver;
import tools.jackson.databind.json.JsonMapper;

/** Sesión de cada estación y acciones que puede hacer. */
@Configuration
class ConfiguracionDeSeguridad {

    private static final String SESION = "/api/sesion";
    private static final String CAJA = Estacion.CAJA.name();
    private static final String COCINA = Estacion.COCINA.name();

    @Bean
    SecurityFilterChain seguridad(
            HttpSecurity http,
            JsonMapper json,
            @Qualifier("handlerExceptionResolver") HandlerExceptionResolver errores) {
        CsrfTokenRepository tokens = CookieCsrfTokenRepository.withHttpOnlyFalse();
        return http
                .authorizeHttpRequests(permisos -> permisos
                        .dispatcherTypeMatchers(DispatcherType.ERROR).permitAll()
                        .requestMatchers(GET, "/api/health").permitAll()
                        .requestMatchers(SESION).permitAll()
                        .requestMatchers(POST, "/api/pedidos").hasRole(CAJA)
                        .requestMatchers(PUT, "/api/pedidos/{id}").hasRole(CAJA)
                        .requestMatchers(POST, "/api/pedidos/{id}/cancelar").hasRole(CAJA)
                        .requestMatchers(POST, "/api/pedidos/{id}/pagar").hasRole(CAJA)
                        .requestMatchers(POST, "/api/pedidos/{id}/entregar").hasRole(CAJA)
                        .requestMatchers(POST, "/api/pedidos/{id}/empezar").hasRole(COCINA)
                        .requestMatchers(POST, "/api/pedidos/{id}/marcar-listo").hasRole(COCINA)
                        // Las consultas son de ambas. Aquí llega también lo que no existe, que responde 404 o 405
                        .anyRequest().authenticated())
                .formLogin(inicio -> inicio
                        .loginProcessingUrl(SESION)
                        .usernameParameter("cuenta")
                        .passwordParameter("clave")
                        .successHandler(responderConLaEstacion(json))
                        .failureHandler((solicitud, respuesta, error) ->
                                errores.resolveException(solicitud, respuesta, null, error)))
                .logout(cierre -> cierre
                        .logoutRequestMatcher(PathPatternRequestMatcher.withDefaults().matcher(DELETE, SESION))
                        .logoutSuccessHandler(new HttpStatusReturningLogoutSuccessHandler(HttpStatus.NO_CONTENT)))
                .sessionManagement(sesiones -> sesiones
                        .maximumSessions(1)
                        // Para entonces la sesión reemplazada ya se cerró, y la solicitud sigue como anónima.
                        // La respuesta de Spring Security es un texto en inglés con código 200.
                        .expiredSessionStrategy(evento -> {
                            // Al cerrarla se borró el token. Sin uno nuevo, volver a entrar respondería 403
                            tokens.loadDeferredToken(evento.getRequest(), evento.getResponse()).get();
                            evento.getFilterChain().doFilter(evento.getRequest(), evento.getResponse());
                        }))
                // El token viaja en la cookie y la cabecera que Angular usa por defecto
                .csrf(csrf -> csrf.spa().csrfTokenRepository(tokens))
                // Guarda la solicitud rechazada en una sesión nueva, también para visitantes anónimos
                .requestCache(RequestCacheConfigurer::disable)
                // Los filtros actúan antes que los controladores: sus errores se envían a ManejadorDeErrores
                .exceptionHandling(rechazos -> rechazos
                        .authenticationEntryPoint((solicitud, respuesta, error) ->
                                errores.resolveException(solicitud, respuesta, null, error))
                        .accessDeniedHandler((solicitud, respuesta, error) ->
                                errores.resolveException(solicitud, respuesta, null, error)))
                .build();
    }

    /** Avisa a Spring Security de las sesiones cerradas o vencidas, para que no cuenten en el límite. */
    @Bean
    HttpSessionEventPublisher eventosDeSesion() {
        return new HttpSessionEventPublisher();
    }

    private static AuthenticationSuccessHandler responderConLaEstacion(JsonMapper json) {
        return (solicitud, respuesta, autenticacion) -> {
            respuesta.setContentType(MediaType.APPLICATION_JSON_VALUE);
            json.writeValue(respuesta.getOutputStream(), RespuestaDeSesion.de(autenticacion));
        };
    }
}
