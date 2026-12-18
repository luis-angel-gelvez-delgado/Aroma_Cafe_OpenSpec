# Design

## Context

La motivación está en proposal.md (Why) y el comportamiento esperado en `specs/`. Del código actual influye lo siguiente:

- El backend usa Spring Boot 4.1.3, que trae Spring Security 7.1.3. Todavía no incluye seguridad.
- `ManejadorDeErrores` da formato a los errores que pasan por los controladores. Los de Spring Security ocurren antes, en los filtros, y no llegan a él.
- Cada acción sobre un pedido ya tiene su propio endpoint, así que un permiso equivale a un método y una ruta.
- `PedidosEnPantalla` ya distingue una respuesta de la API por su `codigo`, y muestra "Sin conexión" ante cualquier fallo de la consulta automática.
- Las pruebas de la API hacen solicitudes HTTP reales, sin sesión. `EstadoDelSistemaIT` y `BaseDeDatosDetenidaIT` usan su propio cliente.
- El navegador ve la aplicación y la API en el mismo origen, gracias al proxy de desarrollo. No hace falta CORS.

## Goals / Non-Goals

**Goals:**

- Que la tabla de permisos esté en un solo lugar y se lea igual que la del alcance.
- Usar los mecanismos de Spring Security para la sesión, su renovación y el límite por cuenta, en lugar de escribirlos.
- Que todos los rechazos tengan el formato común de errores.

**Non-Goals:**

- Llevar la estación al dominio. Ninguna regla de negocio depende de ella: el permiso es sobre quién llama a la API.
- Conservar sesiones entre reinicios o compartirlas entre instancias.

## Decisions

### 1. La seguridad vive en el adaptador web

`ConfiguracionDeSeguridad` y el enum `Estacion` (`CAJA`, `COCINA`) van en `adaptador.entrada.web`, junto al manejador de errores que reutilizan. Dominio y aplicación no cambian, y `ArquitecturaHexagonalTest` sigue valiendo.

*Alternativa:* un puerto de autenticación con su adaptador. Sería una capa intermedia sin ninguna regla propia.

### 2. Cuentas en memoria, tomadas de `.env`

`application.yml` asigna `cafe-aroma.cuentas.caja: ${CAJA_PASSWORD:}` y su equivalente de cocina. Al arrancar se crea un `InMemoryUserDetailsManager` con las dos cuentas y las contraseñas cifradas con bcrypt.

- El valor por defecto vacío permite que la validación propia falle con un mensaje que nombra la variable, en lugar del error de Spring por una propiedad sin resolver.
- La validación se hace al crear las cuentas y no al enlazar las propiedades, porque el informe de errores de Spring Boot puede imprimir el valor rechazado.
- El máximo de 72 es el límite de bcrypt, que cuenta bytes. `.env.example` pide solo letras sin tildes ni ñ, números y guiones, de modo que coinciden.
- Las pruebas definen sus contraseñas en `backend/src/test/resources/config/application.yml`, que tiene prioridad sobre el de la aplicación, y siguen sin necesitar `.env`.

*Alternativa:* una tabla `cuenta` creada con Flyway y llenada en el primer arranque. Habría dos fuentes para la misma contraseña, y cambiar `.env` después de instalar no tendría efecto, como ya pasa con MySQL. Aporta algo solo si las cuentas se administran desde el sistema, y eso está fuera del alcance.

### 3. Endpoints de la sesión

| Solicitud | Quién la atiende | Respuesta |
|---|---|---|
| `POST /api/sesion` | `formLogin`, con `cuenta` y `clave` como formulario | 200 `{"estacion": "CAJA"}` |
| `GET /api/sesion` | Un controlador | 200 `{"estacion": "CAJA"}` o `{"estacion": null}` |
| `DELETE /api/sesion` | `logout` | 204 |

`formLogin` aplica por sí solo el cambio de identificador, el límite de sesiones y la renovación del token CSRF. Solo se reemplazan sus respuestas, que por defecto son redirecciones. También se desactiva la caché de solicitudes, que crearía sesiones para visitantes anónimos.

*Alternativa:* un controlador que reciba JSON. Es más uniforme con el resto de la API, pero habría que invocar a mano cada uno de esos pasos, y olvidar uno es un fallo de seguridad silencioso.

`GET` responde 200 sin sesión porque no tenerla es una respuesta normal a esa pregunta. Así, en el frontend todo 401 que no venga del inicio de sesión significa que la sesión terminó.

### 4. Una sesión por cuenta

`maximumSessions(1)` sin impedir el nuevo inicio de sesión, con `SessionRegistry` en memoria y `HttpSessionEventPublisher`, que retira del registro las sesiones cerradas o vencidas.

Por defecto, el filtro que detecta una sesión reemplazada responde un texto en inglés con código 200, que el frontend tomaría por una respuesta válida. Se configura una `SessionInformationExpiredStrategy` que continúa la cadena de filtros: para entonces el filtro ya cerró la sesión, y la solicitud sigue como anónima. Las rutas protegidas responden 401 por el mismo camino que cualquier otra falta de sesión, y `GET /api/health` y `GET /api/sesion` siguen funcionando.

No se distingue en la respuesta la sesión reemplazada de la vencida. Solo la primera solicitud tras el reemplazo podría saberlo, y con varias en curso el aviso dependería de cuál llegara antes.

### 5. Duración y cookie

`server.servlet.session.timeout: 12h`. La cookie es `HttpOnly` y `SameSite=Strict`. Tomcat agrega `Secure` cuando la solicitud llega por HTTPS; no se fuerza, porque impediría iniciar sesión por HTTP en la red local.

### 6. Permisos por método y ruta

Una sola lista de `requestMatchers` en la configuración reproduce la tabla de la spec, con un rol por estación. `GET /api/health` y `/api/sesion` son públicas, y lo demás exige sesión con `anyRequest().authenticated()`. También se permiten los despachos internos de tipo `ERROR`.

Con una sesión, una ruta o un método que no existen llegan a Spring MVC y responden 404 o 405, como hoy. El costo es que un endpoint nuevo sin regla quedaría abierto a las dos estaciones. Una prueba recorre los endpoints registrados que modifican datos y falla si alguno no rechaza a exactamente una estación.

*Alternativa:* `@PreAuthorize` en cada método. Reparte la tabla entre los controladores, y el permiso se comprobaría después de leer el cuerpo: cocina recibiría 400 en lugar de 403 con datos inválidos.

### 7. Errores de los filtros con el formato común

El punto de entrada (401), el rechazo por permisos (403) y el fallo del inicio de sesión delegan en el `HandlerExceptionResolver` de Spring MVC, que llega a `ManejadorDeErrores`. Allí se agregan los casos nuevos a `CodigoDeError`:

| Excepción | `codigo` |
|---|---|
| Fallo de `formLogin` por credenciales | `CREDENCIALES_INVALIDAS` |
| Otra `AuthenticationException` | `SESION_REQUERIDA` |
| `CsrfException` | `SOLICITUD_NO_VERIFICADA` |
| Otra `AccessDeniedException` | `PERMISO_DENEGADO` |

Un fallo interno durante el inicio de sesión (`AuthenticationServiceException`) responde 500, no 401.

### 8. Protección CSRF con las convenciones de Angular

Se usa `csrf.spa()`: el token viaja en la cookie `XSRF-TOKEN` y `HttpClient` de Angular lo devuelve solo en la cabecera `X-XSRF-TOKEN`, sin configuración.

El token cambia al iniciar sesión y se borra al cerrarla. Spring Security también lo borra cuando detecta una sesión reemplazada; como esa solicitud puede ser la propia consulta de la sesión, la estrategia de la decisión 4 entrega uno nuevo antes de continuar. Por todo esto el frontend pide siempre `GET /api/sesion` justo antes de enviar el inicio de sesión. Sin ese paso, volver a entrar después de cerrar la sesión respondería 403.

*Alternativa:* confiar solo en `SameSite=Strict`. No cubre otras aplicaciones del mismo equipo en otro puerto, porque el navegador las considera el mismo sitio.

### 9. Frontend: servicio, guardas e interceptor

Todo va en `src/app/sesion/`. No se guarda la estación en memoria: las guardas la preguntan a la API al entrar en una ruta, así que una sesión cambiada en otra pestaña no deja un dato viejo.

- **`Sesion`:** `consultar()`, `iniciar()` y `cerrar()`, con límite de 10 segundos, y un signal con el aviso pendiente para `/login`.
- **Guarda de `/caja` y `/cocina`:** deja pasar a su estación, lleva a la otra a su pantalla y, sin sesión, a `/login`. Si no puede preguntar, va a `/login` con el aviso de conexión.
- **Guarda de `/` y `/login`:** con sesión lleva a la pantalla de la estación. Si hay un aviso pendiente no vuelve a preguntar, para no sumar otra espera de hasta 10 segundos.
- **Interceptor:** ante un 401 con `codigo` `SESION_REQUERIDA`, deja el aviso, navega a `/login` y propaga el error. La pantalla se destruye al navegar y con ella terminan sus consultas.
- **`PedidosEnPantalla`:** si la consulta automática recibe 401, no marca pérdida de conexión ni programa otra. Las acciones no cambian: un 401 con `codigo` ya se trata como rechazado, sin recargar ni repetir.

*Alternativa:* tratar el 401 en cada pantalla. Habría que repetirlo también en la consulta del catálogo y en las pantallas del historial.

Un 403 no necesita tratamiento propio: la pantalla ya muestra el `detail`. Solo ocurre si se cambia de cuenta en otra pestaña del mismo navegador, porque todas comparten la cookie.

### 10. Encabezado con "Cerrar sesión"

Un componente compartido muestra el título de la pantalla y el botón. El botón se desactiva mientras `PedidosEnPantalla` está ocupada: cerrar la sesión durante un pago escondería el cambio que hay que devolver. Si el cierre falla, no se navega, porque la sesión seguiría abierta en el servidor.

El componente recibe de la página si hay algo que perder. En cocina siempre es que no. En caja lo indica el formulario del pedido nuevo, que sigue existiendo aunque esté oculto por un cobro o una edición:

- Hay un pedido a medio armar si tiene líneas, un nombre que no sea solo espacios o una modalidad, o si se está armando una línea con el producto ya elegido. Haber tocado solo una categoría no cuenta, y volver a las tres tarjetas descarta la línea.
- La confirmación aparece en el mismo encabezado, con "Sí, cerrar sesión" y "No", como la cancelación de un pedido. La pregunta ocupa su propia línea, para que un doble toque en "Cerrar sesión" no confirme.
- Una edición sin guardar no pide confirmación, porque el pedido ya está registrado y conserva sus datos anteriores.

*Alternativa:* `confirm()` del navegador. Detiene las actualizaciones automáticas mientras está abierto y no sigue el estilo de las pantallas.

### 11. Pruebas

- **Backend:** `PruebaDeApi` inicia sesión con un cliente por estación, cada uno con sus cookies y su token, y elige el cliente según la acción. La sesión única se prueba con dos clientes de la misma cuenta. El plazo de 12 horas se comprueba leyendo la configuración efectiva, y la respuesta a una sesión vencida, con una cookie desconocida.
- **Frontend:** por la ruta, como hoy. `PantallaDePrueba` responde la consulta de la sesión al abrir.
- **Navegador:** sesión única entre dos navegadores, recarga y botón "Atrás", contra el backend real.

## Risks / Trade-offs

- **[Sin HTTPS, la contraseña y la cookie viajan legibles por la red]** → En un mismo equipo no hay exposición. Antes de usar una tablet en la red de la cafetería hay que publicar el sistema con HTTPS o en una red aislada. El `README.md` lo advierte.
- **[No hay límite de intentos de inicio de sesión]** → Contraseñas de 8 caracteres o más y bcrypt, que hace lento cada intento. Un bloqueo permitiría dejar a caja sin servicio.
- **[Dos inicios de sesión de la misma cuenta en el mismo instante pueden quedar ambos activos]** → Spring Security cuenta y registra en pasos separados. El siguiente inicio de sesión cierra los sobrantes, y la versión del pedido evita que dos acciones se pisen.
- **[Reiniciar el backend cierra las sesiones]** → Las pantallas llevan solas al inicio de sesión. Conviene reiniciar fuera del horario de atención.
- **[Un pedido a medio armar se pierde si la sesión termina]** → Ocurre si alguien inicia sesión como caja en otro equipo, si la sesión vence o si se reinicia el backend. El aviso de `/login` indica por qué terminó la sesión. Si la cierra caja, antes se pide confirmación.
- **[Caja y cocina no se pueden abrir a la vez en el mismo navegador]** → Para probar ambas en un PC se usa una ventana privada. Se documenta en `README.md`.

## Migration Plan

1. Agregar `CAJA_PASSWORD` y `COCINA_PASSWORD` al `.env`.
2. Publicar backend y frontend juntos: el frontend anterior no puede iniciar sesión.

No hay migraciones de base de datos. Para revertir se vuelve a la versión anterior de ambos; las variables sobrantes no estorban, pero el sistema queda otra vez sin control de acceso.
