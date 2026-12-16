package com.cafearoma.dominio;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.function.ToIntFunction;

/** Pedido de mostrador. Es el único que cambia su estado. */
public final class Pedido {

    private static final ZoneId ZONA_DE_COLOMBIA = ZoneId.of("America/Bogota");
    private static final int LARGO_MAXIMO_DEL_CLIENTE = 100;

    private final Long id;
    private final Long version;
    private final int numero;
    private final LocalDate fecha;
    private final Instant registradoEn;
    private EstadoPedido estado;
    private String cliente;
    private Modalidad modalidad;
    private List<Linea> lineas;
    private long total;
    private Pago pago;

    private Pedido(Long id, Long version, int numero, LocalDate fecha, Instant registradoEn, EstadoPedido estado,
            String cliente, Modalidad modalidad, List<Linea> lineas, long total, Pago pago) {
        this.id = id;
        this.version = version;
        this.numero = numero;
        this.fecha = fecha;
        this.registradoEn = registradoEn;
        this.estado = estado;
        this.cliente = cliente;
        this.modalidad = modalidad;
        this.lineas = List.copyOf(lineas);
        this.total = total;
        this.pago = pago;
    }

    /**
     * Crea un pedido en espera.
     *
     * @param numerador entrega el número siguiente de una fecha; solo se usa si los datos son válidos
     */
    public static Pedido registrar(
            DatosDelPedido datos, Catalogo catalogo, Instant ahora, ToIntFunction<LocalDate> numerador) {
        String cliente = clienteValido(datos.cliente());
        Modalidad modalidad = modalidadValida(datos.modalidad());
        List<Linea> lineas = lineasValidas(datos.lineas(), catalogo);
        LocalDate fecha = LocalDate.ofInstant(ahora, ZONA_DE_COLOMBIA);
        return new Pedido(null, null, numerador.applyAsInt(fecha), fecha, ahora.truncatedTo(ChronoUnit.MILLIS),
                EstadoPedido.EN_ESPERA, cliente, modalidad, lineas, sumar(lineas), null);
    }

    /** Recupera un pedido ya guardado, tal como estaba. */
    public static Pedido reconstruir(long id, long version, int numero, LocalDate fecha, Instant registradoEn,
            EstadoPedido estado, String cliente, Modalidad modalidad, List<Linea> lineas, long total, Pago pago) {
        return new Pedido(id, version, numero, fecha, registradoEn, estado, cliente, modalidad, lineas, total, pago);
    }

    /** Reemplaza los datos del pedido y recalcula todos los precios con el catálogo recibido. */
    public void editar(Long versionConsultada, DatosDelPedido datos, Catalogo catalogo) {
        comprobar(Accion.EDITAR, versionConsultada);
        String clienteNuevo = clienteValido(datos.cliente());
        Modalidad modalidadNueva = modalidadValida(datos.modalidad());
        List<Linea> lineasNuevas = lineasValidas(datos.lineas(), catalogo);
        cliente = clienteNuevo;
        modalidad = modalidadNueva;
        lineas = lineasNuevas;
        total = sumar(lineasNuevas);
    }

    public void pagar(Long versionConsultada, Long valorRecibido, Instant ahora) {
        comprobar(Accion.PAGAR, versionConsultada);
        pago = Pago.crear(total, valorRecibido, ahora);
        estado = Accion.PAGAR.destino();
    }

    public void cancelar(Long versionConsultada) {
        cambiarEstado(Accion.CANCELAR, versionConsultada);
    }

    public void empezar(Long versionConsultada) {
        cambiarEstado(Accion.EMPEZAR, versionConsultada);
    }

    public void marcarListo(Long versionConsultada) {
        cambiarEstado(Accion.MARCAR_LISTO, versionConsultada);
    }

    public void entregar(Long versionConsultada) {
        cambiarEstado(Accion.ENTREGAR, versionConsultada);
    }

    private void cambiarEstado(Accion accion, Long versionConsultada) {
        comprobar(accion, versionConsultada);
        estado = accion.destino();
    }

    private void comprobar(Accion accion, Long versionConsultada) {
        if (estado != accion.origen()) {
            throw new AccionNoPermitidaException(accion, estado);
        }
        if (versionConsultada == null) {
            throw new DatosInvalidosException("Falta la versión del pedido");
        }
        if (!versionConsultada.equals(version)) {
            throw new PedidoModificadoException();
        }
    }

    private static String clienteValido(String cliente) {
        String nombre = cliente == null ? "" : cliente.strip();
        if (nombre.isEmpty()) {
            throw new DatosInvalidosException("Falta el nombre del cliente");
        }
        if (nombre.codePointCount(0, nombre.length()) > LARGO_MAXIMO_DEL_CLIENTE) {
            throw new DatosInvalidosException(
                    "El nombre del cliente no puede tener más de " + LARGO_MAXIMO_DEL_CLIENTE + " caracteres");
        }
        return nombre;
    }

    private static Modalidad modalidadValida(Modalidad modalidad) {
        if (modalidad == null) {
            throw new DatosInvalidosException("Falta la modalidad del pedido");
        }
        return modalidad;
    }

    private static List<Linea> lineasValidas(List<DatosDeLinea> datos, Catalogo catalogo) {
        if (datos == null || datos.isEmpty()) {
            throw new DatosInvalidosException("El pedido debe tener al menos un producto");
        }
        List<Linea> lineas = new ArrayList<>();
        for (DatosDeLinea linea : datos) {
            try {
                lineas.add(Linea.crear(linea, catalogo));
            } catch (DatosInvalidosException e) {
                throw new DatosInvalidosException("Línea %d: %s".formatted(lineas.size() + 1, e.getMessage()));
            }
        }
        return List.copyOf(lineas);
    }

    private static long sumar(List<Linea> lineas) {
        return lineas.stream().mapToLong(Linea::subtotal).sum();
    }

    /** {@code null} si el pedido aún no se ha guardado. */
    public Long id() {
        return id;
    }

    /** {@code null} si el pedido aún no se ha guardado. */
    public Long version() {
        return version;
    }

    public int numero() {
        return numero;
    }

    public LocalDate fecha() {
        return fecha;
    }

    public Instant registradoEn() {
        return registradoEn;
    }

    public EstadoPedido estado() {
        return estado;
    }

    public String cliente() {
        return cliente;
    }

    public Modalidad modalidad() {
        return modalidad;
    }

    public List<Linea> lineas() {
        return lineas;
    }

    public long total() {
        return total;
    }

    /** {@code null} si el pedido no se ha pagado. */
    public Pago pago() {
        return pago;
    }
}
