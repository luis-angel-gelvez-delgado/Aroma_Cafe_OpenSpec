package com.cafearoma.adaptador.entrada.web;

import com.cafearoma.aplicacion.puerto.entrada.CambiarEstadoDelPedido;
import com.cafearoma.aplicacion.puerto.entrada.ConsultarPedidos;
import com.cafearoma.aplicacion.puerto.entrada.EditarPedido;
import com.cafearoma.aplicacion.puerto.entrada.PagarPedido;
import com.cafearoma.aplicacion.puerto.entrada.RegistrarPedido;
import com.cafearoma.dominio.EstadoPedido;
import com.cafearoma.dominio.FiltroDelHistorial;
import java.net.URI;
import java.time.LocalDate;
import java.util.List;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/pedidos")
class ControladorDePedidos {

    private final RegistrarPedido registrarPedido;
    private final ConsultarPedidos consultarPedidos;
    private final EditarPedido editarPedido;
    private final PagarPedido pagarPedido;
    private final CambiarEstadoDelPedido cambiarEstado;

    ControladorDePedidos(
            RegistrarPedido registrarPedido,
            ConsultarPedidos consultarPedidos,
            EditarPedido editarPedido,
            PagarPedido pagarPedido,
            CambiarEstadoDelPedido cambiarEstado) {
        this.registrarPedido = registrarPedido;
        this.consultarPedidos = consultarPedidos;
        this.editarPedido = editarPedido;
        this.pagarPedido = pagarPedido;
        this.cambiarEstado = cambiarEstado;
    }

    @PostMapping
    ResponseEntity<RespuestaDePedido> registrar(@RequestBody SolicitudDePedido solicitud) {
        RespuestaDePedido pedido = RespuestaDePedido.de(registrarPedido.registrar(solicitud.datos()));
        return ResponseEntity.created(URI.create("/api/pedidos/" + pedido.id())).body(pedido);
    }

    @GetMapping
    List<RespuestaDePedido> listar(@RequestParam("estado") List<EstadoPedido> estados) {
        return consultarPedidos.listarActivos(estados).stream().map(RespuestaDePedido::de).toList();
    }

    @GetMapping("/historial")
    RespuestaDelHistorial historial(
            @RequestParam @DateTimeFormat(pattern = "uuuu-MM-dd") LocalDate desde,
            @RequestParam @DateTimeFormat(pattern = "uuuu-MM-dd") LocalDate hasta,
            @RequestParam(required = false) EstadoPedido estado,
            @RequestParam(required = false) String cliente,
            @RequestParam(defaultValue = "1") int pagina) {
        return RespuestaDelHistorial.de(
                consultarPedidos.historial(new FiltroDelHistorial(desde, hasta, estado, cliente), pagina));
    }

    @GetMapping("/{id}")
    RespuestaDePedido consultar(@PathVariable long id) {
        return RespuestaDePedido.de(consultarPedidos.consultar(id));
    }

    @PutMapping("/{id}")
    RespuestaDePedido editar(@PathVariable long id, @RequestBody SolicitudDePedido solicitud) {
        return RespuestaDePedido.de(editarPedido.editar(id, solicitud.version(), solicitud.datos()));
    }

    @PostMapping("/{id}/pagar")
    RespuestaDePedido pagar(@PathVariable long id, @RequestBody SolicitudDePago solicitud) {
        return RespuestaDePedido.de(pagarPedido.pagar(id, solicitud.version(), solicitud.valorRecibido()));
    }

    @PostMapping("/{id}/cancelar")
    RespuestaDePedido cancelar(@PathVariable long id, @RequestBody SolicitudDeAccion solicitud) {
        return RespuestaDePedido.de(cambiarEstado.cancelar(id, solicitud.version()));
    }

    @PostMapping("/{id}/empezar")
    RespuestaDePedido empezar(@PathVariable long id, @RequestBody SolicitudDeAccion solicitud) {
        return RespuestaDePedido.de(cambiarEstado.empezar(id, solicitud.version()));
    }

    @PostMapping("/{id}/marcar-listo")
    RespuestaDePedido marcarListo(@PathVariable long id, @RequestBody SolicitudDeAccion solicitud) {
        return RespuestaDePedido.de(cambiarEstado.marcarListo(id, solicitud.version()));
    }

    @PostMapping("/{id}/entregar")
    RespuestaDePedido entregar(@PathVariable long id, @RequestBody SolicitudDeAccion solicitud) {
        return RespuestaDePedido.de(cambiarEstado.entregar(id, solicitud.version()));
    }
}
