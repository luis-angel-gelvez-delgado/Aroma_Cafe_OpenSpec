package com.cafearoma.adaptador.entrada.web;

import com.cafearoma.dominio.AccionNoPermitidaException;
import com.cafearoma.dominio.DatosInvalidosException;
import com.cafearoma.dominio.ErrorDeNegocio;
import com.cafearoma.dominio.PagoInsuficienteException;
import com.cafearoma.dominio.PedidoModificadoException;
import com.cafearoma.dominio.PedidoNoEncontradoException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.AuthenticationServiceException;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.web.csrf.CsrfException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

/** Da a todos los errores el mismo formato, con un mensaje en español y sin datos internos. */
@RestControllerAdvice
class ManejadorDeErrores extends ResponseEntityExceptionHandler {

    @ExceptionHandler
    ResponseEntity<Object> rechazoDelNegocio(ErrorDeNegocio error, WebRequest solicitud) {
        CodigoDeError codigo = switch (error) {
            case DatosInvalidosException e -> CodigoDeError.DATOS_INVALIDOS;
            case PedidoNoEncontradoException e -> CodigoDeError.PEDIDO_NO_ENCONTRADO;
            case AccionNoPermitidaException e -> CodigoDeError.ACCION_NO_PERMITIDA;
            case PedidoModificadoException e -> CodigoDeError.PEDIDO_MODIFICADO;
            case PagoInsuficienteException e -> CodigoDeError.PAGO_INSUFICIENTE;
        };
        return responder(error, codigo, error.getMessage(), new HttpHeaders(), solicitud);
    }

    /** Falta de sesión o inicio de sesión fallido. Lo envía {@link ConfiguracionDeSeguridad}. */
    @ExceptionHandler
    ResponseEntity<Object> sinSesion(AuthenticationException error, WebRequest solicitud) {
        return switch (error) {
            case AuthenticationServiceException e -> falloInterno(e, new HttpHeaders(), solicitud);
            case BadCredentialsException e -> responder(e, CodigoDeError.CREDENCIALES_INVALIDAS,
                    "La estación o la contraseña no son correctas", new HttpHeaders(), solicitud);
            default -> responder(error, CodigoDeError.SESION_REQUERIDA,
                    "Inicia sesión para continuar", new HttpHeaders(), solicitud);
        };
    }

    @ExceptionHandler
    ResponseEntity<Object> accesoRechazado(AccessDeniedException error, WebRequest solicitud) {
        if (error instanceof CsrfException) {
            return responder(error, CodigoDeError.SOLICITUD_NO_VERIFICADA,
                    "No se pudo verificar el origen de la solicitud. Recarga la página e inténtalo de nuevo",
                    new HttpHeaders(), solicitud);
        }
        return responder(error, CodigoDeError.PERMISO_DENEGADO,
                "Tu estación no tiene permiso para hacer esta acción", new HttpHeaders(), solicitud);
    }

    @ExceptionHandler
    ResponseEntity<Object> falloInesperado(Exception error, WebRequest solicitud) {
        return falloInterno(error, new HttpHeaders(), solicitud);
    }

    /** Errores que detecta Spring antes de llegar al controlador: ruta, método, parámetros y cuerpo. */
    @Override
    protected ResponseEntity<Object> handleExceptionInternal(
            Exception error, Object cuerpo, HttpHeaders cabeceras, HttpStatusCode estado, WebRequest solicitud) {
        if (estado.is5xxServerError()) {
            return falloInterno(error, cabeceras, solicitud);
        }
        if (estado.isSameCodeAs(CodigoDeError.DATOS_INVALIDOS.estado())) {
            return responder(error, CodigoDeError.DATOS_INVALIDOS, describir(error), cabeceras, solicitud);
        }
        ProblemDetail problema = ProblemDetail.forStatusAndDetail(
                estado, "La API no admite esta ruta, este método o este formato");
        problema.setProperty("codigo", "SOLICITUD_NO_ADMITIDA");
        return super.handleExceptionInternal(error, problema, cabeceras, estado, solicitud);
    }

    private ResponseEntity<Object> falloInterno(Exception error, HttpHeaders cabeceras, WebRequest solicitud) {
        logger.error("Fallo inesperado al atender una solicitud", error);
        return responder(error, CodigoDeError.ERROR_INTERNO,
                "Ocurrió un error en el sistema. Inténtalo de nuevo en unos minutos", cabeceras, solicitud);
    }

    private ResponseEntity<Object> responder(
            Exception error, CodigoDeError codigo, String detalle, HttpHeaders cabeceras, WebRequest solicitud) {
        ProblemDetail problema = ProblemDetail.forStatusAndDetail(codigo.estado(), detalle);
        problema.setProperty("codigo", codigo.name());
        return super.handleExceptionInternal(error, problema, cabeceras, codigo.estado(), solicitud);
    }

    private static String describir(Exception error) {
        return switch (error) {
            case HttpMessageNotReadableException e ->
                    "El cuerpo de la solicitud no es un JSON válido o tiene un valor que no se admite";
            case MissingServletRequestParameterException e ->
                    "Falta el parámetro '%s'".formatted(e.getParameterName());
            case MethodArgumentTypeMismatchException e ->
                    "El valor de '%s' no es válido".formatted(e.getName());
            default -> "La solicitud no es válida";
        };
    }
}
