# acceso-por-estacion Specification

## Purpose

Garantiza que solo las estaciones de caja y cocina usen la API, cada una con su cuenta, con una sola sesión activa y con permiso únicamente para las acciones que le corresponden.

## Requirements

### Requirement: Cuentas de las estaciones
El sistema SHALL tener exactamente dos cuentas, `CAJA` y `COCINA`, disponibles desde el primer arranque. Sus contraseñas SHALL tomarse de la configuración de la instalación en cada arranque, y MUST NOT aparecer en el código, en el repositorio, en los registros ni en las respuestas de la API.

#### Scenario: Primer arranque
- **WHEN** el backend arranca por primera vez con las dos contraseñas configuradas
- **THEN** se puede iniciar sesión con las dos cuentas, sin ningún paso adicional

#### Scenario: Cambio de contraseña
- **WHEN** se cambia la contraseña de caja en la configuración y se reinicia el backend
- **THEN** caja inicia sesión con la contraseña nueva y la anterior se rechaza

### Requirement: Contraseñas obligatorias para arrancar
El backend MUST NOT quedar en marcha si falta la contraseña de una cuenta o si no tiene entre 8 y 72 caracteres. El error SHALL indicar qué variable hay que corregir, sin mostrar su valor.

#### Scenario: Contraseña ausente o vacía
- **WHEN** el backend arranca sin la contraseña de cocina, o con ella vacía
- **THEN** el arranque termina con un error que nombra `COCINA_PASSWORD`

#### Scenario: Contraseña demasiado corta
- **WHEN** el backend arranca con una contraseña de caja de 7 caracteres
- **THEN** el arranque termina con un error que nombra `CAJA_PASSWORD` y el mínimo, sin mostrar la contraseña

### Requirement: Inicio de sesión
La API SHALL iniciar la sesión con `POST /api/sesion`, que recibe la cuenta y su contraseña. Si son correctas, responde con código 200 y la estación, y entrega la sesión en una cookie que el código de la página no puede leer. El identificador de sesión SHALL cambiar en cada inicio de sesión.

#### Scenario: Credenciales correctas
- **WHEN** se inicia sesión como `CAJA` con su contraseña
- **THEN** la API responde con código 200 y `estacion` igual a `CAJA`, y las solicitudes siguientes con esa cookie se atienden como caja

#### Scenario: Credenciales incorrectas
- **WHEN** se inicia sesión con una contraseña incorrecta, con una cuenta que no existe o sin alguno de los datos
- **THEN** la API responde en todos los casos con código 401, `codigo` igual a `CREDENCIALES_INVALIDAS` y el mismo mensaje, y no crea una sesión

#### Scenario: Intento fallido con otra sesión activa
- **WHEN** caja tiene una sesión activa y alguien intenta iniciar sesión como `CAJA` con una contraseña incorrecta
- **THEN** la sesión activa continúa

### Requirement: Una sola sesión por cuenta
Cada cuenta SHALL tener como máximo una sesión activa. Un inicio de sesión nuevo SHALL cerrar la sesión anterior de esa cuenta, sin afectar a la otra.

#### Scenario: Inicio de sesión en otro equipo
- **WHEN** caja tiene una sesión en un equipo e inicia sesión en otro
- **THEN** el segundo equipo queda con la sesión y la siguiente solicitud del primero recibe código 401

#### Scenario: Acción desde la sesión reemplazada
- **WHEN** el primer equipo intenta cobrar un pedido después de que su sesión fue reemplazada
- **THEN** la API responde con código 401 y el pedido no cambia

#### Scenario: Estaciones distintas
- **WHEN** caja tiene una sesión activa y cocina inicia sesión en otro equipo
- **THEN** ambas sesiones quedan activas

#### Scenario: Recuperar la sesión
- **WHEN** el equipo cuya sesión fue reemplazada vuelve a iniciar sesión con la misma cuenta
- **THEN** recupera el acceso y se cierra la sesión del otro equipo

### Requirement: Duración de la sesión
Una sesión SHALL vencer después de 12 horas sin solicitudes y MUST NOT vencer antes por inactividad. Cada solicitud de la sesión reinicia ese plazo.

#### Scenario: Pausa de varias horas
- **WHEN** una estación deja de enviar solicitudes durante 3 horas y después envía una
- **THEN** la solicitud se atiende sin iniciar sesión de nuevo

#### Scenario: Sesión vencida
- **WHEN** pasan más de 12 horas sin solicitudes y la estación envía una
- **THEN** la API responde con código 401

#### Scenario: Reinicio del backend
- **WHEN** el backend se reinicia y una estación envía una solicitud con su cookie anterior
- **THEN** la API responde con código 401

### Requirement: Cierre de sesión
La API SHALL cerrar la sesión con `DELETE /api/sesion`, que responde con código 204 aunque no haya una sesión activa.

#### Scenario: Cierre de una sesión activa
- **WHEN** se cierra una sesión y después se envía una solicitud con la misma cookie
- **THEN** el cierre responde con código 204 y la solicitud siguiente recibe código 401

#### Scenario: Cierre sin sesión
- **WHEN** se solicita el cierre sin una sesión activa
- **THEN** la API responde con código 204

### Requirement: Consulta de la sesión actual
La API SHALL exponer `GET /api/sesion`, que responde siempre con código 200 y la estación de la sesión, o `null` si no hay una activa.

#### Scenario: Con sesión
- **WHEN** cocina consulta su sesión
- **THEN** la respuesta tiene `estacion` igual a `COCINA`

#### Scenario: Sin sesión
- **WHEN** se consulta la sesión sin cookie, o con la de una sesión vencida o reemplazada
- **THEN** la respuesta tiene `estacion` igual a `null`

### Requirement: Sesión obligatoria
La API SHALL exigir una sesión activa en todas sus rutas, salvo `GET /api/health` y las de `/api/sesion`. Sin ella, SHALL responder con código 401 y `codigo` igual a `SESION_REQUERIDA`, sin aplicar ningún cambio.

#### Scenario: Consulta sin sesión
- **WHEN** se consulta el catálogo, un pedido o el listado sin una sesión
- **THEN** la API responde con código 401 y `codigo` igual a `SESION_REQUERIDA`

#### Scenario: Estado del sistema sin sesión
- **WHEN** se consulta `GET /api/health` sin una sesión
- **THEN** la API responde con el estado del sistema

### Requirement: Permisos por estación
La API SHALL permitir cada acción solo a la estación que le corresponde. Si la otra la intenta, SHALL responder con código 403 y `codigo` igual a `PERMISO_DENEGADO`, sin cambiar el pedido.

#### Scenario: Permisos de cada acción
- **WHEN** cada estación envía una solicitud válida
- **THEN** la API la atiende o la rechaza con código 403 según esta tabla:

| Acción | Solicitud | Caja | Cocina |
|---|---|:---:|:---:|
| Registrar | `POST /api/pedidos` | Sí | No |
| Editar | `PUT /api/pedidos/{id}` | Sí | No |
| Cancelar | `POST /api/pedidos/{id}/cancelar` | Sí | No |
| Registrar el pago | `POST /api/pedidos/{id}/pagar` | Sí | No |
| Entregar | `POST /api/pedidos/{id}/entregar` | Sí | No |
| Empezar a preparar | `POST /api/pedidos/{id}/empezar` | No | Sí |
| Marcar listo | `POST /api/pedidos/{id}/marcar-listo` | No | Sí |
| Ver el catálogo | `GET /api/catalogo` | Sí | Sí |
| Ver pedidos y su detalle | `GET /api/pedidos`, `GET /api/pedidos/{id}` | Sí | Sí |
| Ver el historial | `GET /api/pedidos/historial` | Sí | Sí |

#### Scenario: El permiso se comprueba primero
- **WHEN** cocina intenta cobrar un pedido que no existe, o con datos inválidos
- **THEN** la API responde con código 403, sin revelar si el pedido existe

### Requirement: Protección contra solicitudes de otros sitios
Toda solicitud que cambie datos, incluidos el inicio y el cierre de sesión, SHALL llevar un token que la API entrega en una cookie al consultar `GET /api/sesion`. Sin un token válido, la API SHALL responder con código 403 y `codigo` igual a `SOLICITUD_NO_VERIFICADA`, sin aplicar el cambio.

#### Scenario: Solicitud sin token
- **WHEN** llega un pago con la cookie de una sesión de caja, pero sin el token
- **THEN** la API responde con código 403 y `codigo` igual a `SOLICITUD_NO_VERIFICADA`, y el pedido no cambia

#### Scenario: Consulta sin token
- **WHEN** caja consulta los pedidos sin enviar el token
- **THEN** la API responde con código 200
