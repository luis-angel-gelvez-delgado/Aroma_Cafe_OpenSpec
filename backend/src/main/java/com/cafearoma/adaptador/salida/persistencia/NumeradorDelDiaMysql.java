package com.cafearoma.adaptador.salida.persistencia;

import com.cafearoma.aplicacion.puerto.salida.NumeradorDelDia;
import java.time.LocalDate;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Component
class NumeradorDelDiaMysql implements NumeradorDelDia {

    private final JdbcClient jdbc;

    NumeradorDelDiaMysql(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** La fila de la fecha queda bloqueada hasta que termina la transacción, por eso exige una en curso. */
    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public int siguiente(LocalDate fecha) {
        jdbc.sql("""
                INSERT INTO contador_diario (fecha, ultimo_numero) VALUES (:fecha, 1)
                ON DUPLICATE KEY UPDATE ultimo_numero = ultimo_numero + 1""")
                .param("fecha", fecha)
                .update();
        return jdbc.sql("SELECT ultimo_numero FROM contador_diario WHERE fecha = :fecha")
                .param("fecha", fecha)
                .query(Integer.class)
                .single();
    }
}
