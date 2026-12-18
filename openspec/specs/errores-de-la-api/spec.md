# errores-de-la-api Specification

## Purpose

Da a todos los errores de la API un formato común, para que las pantallas distingan cada caso y muestren un mensaje útil sin exponer datos internos del sistema.

## Requirements

### Requirement: Formato común de los errores
Los endpoints de catálogo, pedidos y sesión, así como las solicitudes a rutas que no existen, SHALL responder los errores con `application/problem+json` (RFC 9457), incluyendo `status`, un `detail` en español y un `codigo` estable que identifica el caso.

#### Scenario: Código de cada caso
- **WHEN** una solicitud se rechaza
- **THEN** la respuesta tiene el código HTTP y el `codigo` de su caso:

| Caso | HTTP | `codigo` |
|---|---|---|
| Datos ausentes, mal formados o inválidos | 400 | `DATOS_INVALIDOS` |
| La cuenta o la contraseña no son correctas | 401 | `CREDENCIALES_INVALIDAS` |
| No hay una sesión activa | 401 | `SESION_REQUERIDA` |
| La estación no tiene permiso para la acción | 403 | `PERMISO_DENEGADO` |
| Falta el token contra solicitudes de otros sitios, o no es válido | 403 | `SOLICITUD_NO_VERIFICADA` |
| El pedido no existe | 404 | `PEDIDO_NO_ENCONTRADO` |
| El estado del pedido no permite la acción | 409 | `ACCION_NO_PERMITIDA` |
| El pedido cambió desde que se consultó | 409 | `PEDIDO_MODIFICADO` |
| El valor recibido no cubre el total | 422 | `PAGO_INSUFICIENTE` |
| La ruta, el método o el formato no se admite | 404, 405 o 415 | `SOLICITUD_NO_ADMITIDA` |
| Fallo inesperado | 500 | `ERROR_INTERNO` |

#### Scenario: Línea inválida
- **WHEN** se registra un pedido cuya segunda línea es un Té Helado `PEQUENO`
- **THEN** el `detail` indica que el problema está en la línea 2 y cuál es

#### Scenario: Solicitud que no se puede leer
- **WHEN** se envía un cuerpo que no es JSON válido, o un tamaño que no existe
- **THEN** la API responde con código 400 y `codigo` igual a `DATOS_INVALIDOS`

#### Scenario: Ruta, método o formato no admitido
- **WHEN** una estación con sesión consulta una ruta que no existe, usa un método que la ruta no admite o envía un cuerpo que no es `application/json`
- **THEN** la API responde con código 404, 405 o 415, respectivamente, y `codigo` igual a `SOLICITUD_NO_ADMITIDA`

#### Scenario: Ruta que no existe sin sesión
- **WHEN** se consulta sin sesión una ruta que no existe
- **THEN** la API responde con código 401 y `codigo` igual a `SESION_REQUERIDA`, sin revelar si la ruta existe

#### Scenario: Estado no permitido y versión desactualizada
- **WHEN** se envía una acción con una versión desactualizada sobre un pedido cuyo estado tampoco la permite
- **THEN** la respuesta tiene `codigo` igual a `ACCION_NO_PERMITIDA`

### Requirement: Errores sin datos internos
Las respuestas de error MUST NOT revelar trazas, consultas, nombres de clases ni datos de conexión.

#### Scenario: Base de datos detenida
- **WHEN** se consulta un pedido con la base de datos detenida
- **THEN** la API responde con código 500, `codigo` igual a `ERROR_INTERNO` y un mensaje genérico
