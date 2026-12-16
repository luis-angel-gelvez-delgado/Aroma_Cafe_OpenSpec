package com.cafearoma.dominio;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatExceptionOfType;
import static org.junit.jupiter.params.provider.Arguments.arguments;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.EnumSource;
import org.junit.jupiter.params.provider.MethodSource;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;

class PedidoTest {

    private static final Catalogo CATALOGO = Catalogo.vigente();
    private static final Instant AHORA = Instant.parse("2026-12-16T15:04:05.120987Z");
    private static final LocalDate FECHA = LocalDate.of(2026, 12, 16);
    private static final long VERSION = 3;

    private static final DatosDeLinea LATTE = new DatosDeLinea(
            4, Tamano.GRANDE, List.of(Adicional.DESLACTOSADA, Adicional.SHOT_EXTRA), 1);
    private static final DatosDeLinea CROISSANTS = new DatosDeLinea(8, null, List.of(), 3);
    private static final DatosDeLinea TE_PEQUENO = new DatosDeLinea(7, Tamano.PEQUENO, List.of(), 1);

    @Test
    void registraUnPedidoEnEspera() {
        Pedido pedido = registrar(datos("  Marta ", Modalidad.PARA_LLEVAR, LATTE, CROISSANTS));

        assertThat(pedido.estado()).isEqualTo(EstadoPedido.EN_ESPERA);
        assertThat(pedido.cliente()).isEqualTo("Marta");
        assertThat(pedido.modalidad()).isEqualTo(Modalidad.PARA_LLEVAR);
        assertThat(pedido.lineas()).extracting(Linea::producto).containsExactly("Latte", "Croissant");
        assertThat(pedido.total()).isEqualTo(28000);
        assertThat(pedido.numero()).isEqualTo(7);
        assertThat(pedido.fecha()).isEqualTo(FECHA);
        assertThat(pedido.registradoEn()).isEqualTo("2026-12-16T15:04:05.120Z");
        assertThat(pedido.pago()).isNull();
    }

    @Test
    void sumaLosSubtotales() {
        DatosDeLinea capuchinos = new DatosDeLinea(3, Tamano.MEDIANO, List.of(Adicional.SIN_AZUCAR), 2);

        Pedido pedido = registrar(datos("Marta", Modalidad.PARA_LLEVAR, capuchinos, CROISSANTS));

        assertThat(pedido.lineas()).extracting(Linea::subtotal).containsExactly(16000L, 15000L);
        assertThat(pedido.total()).isEqualTo(31000);
    }

    @ParameterizedTest
    @CsvSource({"2026-12-17T04:59:59.999Z, 2026-12-16", "2026-12-17T05:00:00Z, 2026-12-17"})
    void laFechaEsLaDeColombia(Instant ahora, LocalDate fecha) {
        Pedido pedido = Pedido.registrar(datos("Marta", Modalidad.PARA_LLEVAR, LATTE), CATALOGO, ahora, dia -> 1);

        assertThat(pedido.fecha()).isEqualTo(fecha);
    }

    @ParameterizedTest
    @MethodSource("datosInvalidos")
    void rechazaDatosInvalidosSinPedirNumero(DatosDelPedido datos, String mensaje) {
        assertThatExceptionOfType(DatosInvalidosException.class)
                .isThrownBy(() -> Pedido.registrar(datos, CATALOGO, AHORA, dia -> {
                    throw new AssertionError("No se debe pedir un número");
                }))
                .withMessage(mensaje);
    }

    @ParameterizedTest
    @MethodSource("datosInvalidos")
    void unaEdicionInvalidaNoCambiaElPedido(DatosDelPedido datos, String mensaje) {
        Pedido pedido = en(EstadoPedido.EN_ESPERA);

        assertThatExceptionOfType(DatosInvalidosException.class)
                .isThrownBy(() -> pedido.editar(VERSION, datos, CATALOGO))
                .withMessage(mensaje);
        assertThat(pedido).usingRecursiveComparison().isEqualTo(en(EstadoPedido.EN_ESPERA));
    }

    static Stream<Arguments> datosInvalidos() {
        Modalidad modalidad = Modalidad.CONSUMO_EN_LOCAL;
        return Stream.of(
                arguments(datos(null, modalidad, LATTE), "Falta el nombre del cliente"),
                arguments(datos("   ", modalidad, LATTE), "Falta el nombre del cliente"),
                arguments(datos("a".repeat(101), modalidad, LATTE),
                        "El nombre del cliente no puede tener más de 100 caracteres"),
                arguments(datos("Luz", null, LATTE), "Falta la modalidad del pedido"),
                arguments(datos("Luz", modalidad), "El pedido debe tener al menos un producto"),
                arguments(new DatosDelPedido("Luz", modalidad, null), "El pedido debe tener al menos un producto"),
                arguments(datos("Luz", modalidad, LATTE, TE_PEQUENO),
                        "Línea 2: Té Helado no está disponible en tamaño pequeño"));
    }

    @Test
    void admiteUnNombreDeCienCaracteresSinContarLosEspaciosDeLosExtremos() {
        String nombre = "ñ".repeat(100);

        assertThat(registrar(datos(" " + nombre + " ", Modalidad.PARA_LLEVAR, LATTE)).cliente()).isEqualTo(nombre);
    }

    @Test
    void laEdicionRecalculaLosPreciosYConservaLaIdentidad() {
        Pedido pedido = en(EstadoPedido.EN_ESPERA);
        Catalogo masCaro = new Catalogo(List.of(
                new Producto(4, "Latte", Categoria.BEBIDA_CALIENTE, 8000),
                new Producto(8, "Croissant", Categoria.PANADERIA, 6000)));

        pedido.editar(VERSION, datos("Luz", Modalidad.CONSUMO_EN_LOCAL, LATTE, CROISSANTS), masCaro);

        assertThat(pedido.lineas()).extracting(Linea::precioUnitario).containsExactly(14000L, 6000L);
        assertThat(pedido.total()).isEqualTo(32000);
        assertThat(pedido.cliente()).isEqualTo("Luz");
        assertThat(pedido.modalidad()).isEqualTo(Modalidad.CONSUMO_EN_LOCAL);
        assertThat(pedido.estado()).isEqualTo(EstadoPedido.EN_ESPERA);
        assertThat(pedido).usingRecursiveComparison()
                .comparingOnlyFields("id", "numero", "fecha", "registradoEn")
                .isEqualTo(en(EstadoPedido.EN_ESPERA));
    }

    @ParameterizedTest
    @CsvSource({"20000, 7000", "13000, 0"})
    void elPagoCalculaElCambio(long valorRecibido, long cambio) {
        Pedido pedido = en(EstadoPedido.EN_ESPERA);

        pedido.pagar(VERSION, valorRecibido, AHORA);

        assertThat(pedido.estado()).isEqualTo(EstadoPedido.PAGADO);
        assertThat(pedido.pago())
                .isEqualTo(new Pago(valorRecibido, cambio, Instant.parse("2026-12-16T15:04:05.120Z")));
    }

    @Test
    void unPagoInsuficienteSeRechazaYSePuedeRepetir() {
        Pedido pedido = en(EstadoPedido.EN_ESPERA);

        assertThatExceptionOfType(PagoInsuficienteException.class)
                .isThrownBy(() -> pedido.pagar(VERSION, 12999L, AHORA))
                .withMessage("El valor recibido (12999) no cubre el total del pedido (13000)");
        assertThat(pedido).usingRecursiveComparison().isEqualTo(en(EstadoPedido.EN_ESPERA));

        pedido.pagar(VERSION, 13000L, AHORA);
        assertThat(pedido.estado()).isEqualTo(EstadoPedido.PAGADO);
    }

    @ParameterizedTest
    @NullSource
    @ValueSource(longs = {0, -13000})
    void unPagoSinUnValorPositivoSeRechaza(Long valorRecibido) {
        Pedido pedido = en(EstadoPedido.EN_ESPERA);

        assertThatExceptionOfType(DatosInvalidosException.class)
                .isThrownBy(() -> pedido.pagar(VERSION, valorRecibido, AHORA));
        assertThat(pedido).usingRecursiveComparison().isEqualTo(en(EstadoPedido.EN_ESPERA));
    }

    @Test
    void unPagoRepetidoConservaElPrimero() {
        Pedido pedido = en(EstadoPedido.EN_ESPERA);
        pedido.pagar(VERSION, 20000L, AHORA);
        Pago primero = pedido.pago();

        assertThatExceptionOfType(AccionNoPermitidaException.class)
                .isThrownBy(() -> pedido.pagar(VERSION, 50000L, AHORA.plusSeconds(60)))
                .withMessage("No se puede pagar el pedido porque está pagado");
        assertThat(pedido.pago()).isEqualTo(primero);
    }

    @ParameterizedTest(name = "{0} en {1}")
    @MethodSource("accionesYEstados")
    void cadaAccionSoloSeAplicaDesdeSuEstadoDeOrigen(Accion accion, EstadoPedido estado) {
        Pedido pedido = en(estado);
        EstadoPedido destino = destinoEsperado(accion, estado);

        if (destino != null) {
            ejecutar(accion, pedido, VERSION);
            assertThat(pedido.estado()).isEqualTo(destino);
            return;
        }
        // Con la versión desactualizada también: primero se comprueba el estado
        for (long version : new long[] {VERSION, VERSION - 1}) {
            assertThatExceptionOfType(AccionNoPermitidaException.class)
                    .isThrownBy(() -> ejecutar(accion, pedido, version));
        }
        assertThat(pedido).usingRecursiveComparison().isEqualTo(en(estado));
    }

    static Stream<Arguments> accionesYEstados() {
        return Stream.of(Accion.values())
                .flatMap(accion -> Stream.of(EstadoPedido.values()).map(estado -> arguments(accion, estado)));
    }

    @ParameterizedTest
    @EnumSource
    void cadaAccionExigeLaVersionVigente(Accion accion) {
        Pedido pedido = en(accion.origen());

        assertThatExceptionOfType(PedidoModificadoException.class)
                .isThrownBy(() -> ejecutar(accion, pedido, VERSION - 1));
        assertThatExceptionOfType(DatosInvalidosException.class)
                .isThrownBy(() -> ejecutar(accion, pedido, null))
                .withMessage("Falta la versión del pedido");
        assertThat(pedido).usingRecursiveComparison().isEqualTo(en(accion.origen()));
    }

    /** Transiciones de la spec, escritas aparte para no comprobar el código contra sí mismo. */
    private static EstadoPedido destinoEsperado(Accion accion, EstadoPedido estado) {
        return switch (estado) {
            case EN_ESPERA -> switch (accion) {
                case EDITAR -> EstadoPedido.EN_ESPERA;
                case PAGAR -> EstadoPedido.PAGADO;
                case CANCELAR -> EstadoPedido.CANCELADO;
                default -> null;
            };
            case PAGADO -> accion == Accion.EMPEZAR ? EstadoPedido.EN_PREPARACION : null;
            case EN_PREPARACION -> accion == Accion.MARCAR_LISTO ? EstadoPedido.LISTO_PARA_RECOGER : null;
            case LISTO_PARA_RECOGER -> accion == Accion.ENTREGAR ? EstadoPedido.ENTREGADO : null;
            case ENTREGADO, CANCELADO -> null;
        };
    }

    private static void ejecutar(Accion accion, Pedido pedido, Long version) {
        switch (accion) {
            case EDITAR -> pedido.editar(version, datos("Luz", Modalidad.CONSUMO_EN_LOCAL, CROISSANTS), CATALOGO);
            case PAGAR -> pedido.pagar(version, 20000L, AHORA);
            case CANCELAR -> pedido.cancelar(version);
            case EMPEZAR -> pedido.empezar(version);
            case MARCAR_LISTO -> pedido.marcarListo(version);
            case ENTREGAR -> pedido.entregar(version);
        }
    }

    private static Pedido registrar(DatosDelPedido datos) {
        return Pedido.registrar(datos, CATALOGO, AHORA, dia -> 7);
    }

    /** Pedido guardado de 13000, en el estado indicado. */
    private static Pedido en(EstadoPedido estado) {
        boolean sinPago = estado == EstadoPedido.EN_ESPERA || estado == EstadoPedido.CANCELADO;
        return Pedido.reconstruir(41, VERSION, 7, FECHA, AHORA, estado, "Marta", Modalidad.PARA_LLEVAR,
                List.of(Linea.crear(LATTE, CATALOGO)), 13000, sinPago ? null : new Pago(15000, 2000, AHORA));
    }

    private static DatosDelPedido datos(String cliente, Modalidad modalidad, DatosDeLinea... lineas) {
        return new DatosDelPedido(cliente, modalidad, List.of(lineas));
    }
}
