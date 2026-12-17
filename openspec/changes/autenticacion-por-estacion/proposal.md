# Proposal

## Why

Hoy cualquiera que llegue a la API o a las pantallas puede registrar, cobrar o cancelar pedidos, y por eso el sistema todavía no se puede usar en la cafetería. Este cambio agrega el inicio de sesión por estación y los permisos aprobados en `docs/alcance-v1.md`.

## What Changes

- **Cuentas:** caja y cocina existen desde que se instala el sistema, con sus contraseñas en `.env`. Sin ellas, el backend no arranca.
- **Sesión:** se mantiene con una cookie. Cada cuenta admite una sola sesión activa: un inicio de sesión nuevo cierra la anterior.
- **Permisos:** el backend comprueba en cada solicitud que la estación pueda hacer la acción. Caja registra, edita, cancela, cobra y entrega; cocina empieza y marca listo; ambas consultan.
- **BREAKING:** la API de catálogo y pedidos responde 401 sin sesión y 403 si la acción es de la otra estación. Las solicitudes que cambian datos también necesitan un token contra CSRF.
- **BREAKING:** `.env` necesita dos variables nuevas, `CAJA_PASSWORD` y `COCINA_PASSWORD`.
- **Pantallas:** inicio de sesión en `/login`, cada estación entra solo a su pantalla y un botón "Cerrar sesión" en ambas.
- **Sesión terminada:** cuando la API responde 401 por falta de sesión, la pantalla lleva al inicio de sesión y explica por qué.

### Supuestos aprobados

`docs/alcance-v1.md` no precisa estos puntos. Se aprobaron así el 17/12/2026:

| Tema | Supuesto |
|---|---|
| Dónde viven las cuentas | Se toman de `.env` en cada arranque y no se guardan en la base de datos. Para cambiar una contraseña se edita `.env` y se reinicia el backend. |
| Contraseñas | Entre 8 y 72 caracteres. `.env.example` las trae vacías, para que nadie instale el sistema con una contraseña publicada en el repositorio. |
| Duración de la sesión | Vence tras 12 horas sin solicitudes. Una pantalla abierta consulta cada 4 segundos, así que no vence durante el turno. Una tablet bloqueada unas horas conserva la sesión. |
| Reinicio del backend | Cierra las dos sesiones y hay que iniciarlas de nuevo. |
| Elección de la cuenta | La pantalla ofrece dos opciones, "Caja" y "Cocina", en lugar de un campo para escribir el usuario. |
| Pantalla de la otra estación | Caja no puede abrir `/cocina` ni cocina `/caja`: cada una vuelve a su pantalla. El permiso de consulta de ambas se aplica en la API, y en pantalla llegará con el historial. |
| Aviso al perder la sesión | Un solo mensaje para la sesión vencida y para la reemplazada, que menciona las dos causas. |
| Pedido a medio armar | Se pierde si la sesión termina o si caja la cierra. "Cerrar sesión" pide confirmación solo en ese caso; si no hay un pedido nuevo a medio armar, cierra directo. |
| Estado del sistema | `/estado` y `GET /api/health` siguen siendo públicos. |

### Fuera del alcance

- `historial-de-pedidos`: pedidos del día, historial con filtros y "Ver detalle".
- Cuentas por persona, registro de quién hizo cada acción y pantallas para administrar usuarios o contraseñas.
- Recuperar la contraseña, "recordarme" y segundo factor.
- Bloqueo tras varios intentos fallidos. Con dos cuentas conocidas, permitiría que cualquiera dejara a caja sin acceso.
- HTTPS y la publicación del sistema en la red de la cafetería. El alcance no los define, y hay que resolverlos antes de usarlo allí (ver riesgos en design.md).
- Varias instancias del backend a la vez.

## Capabilities

### New Capabilities

- `acceso-por-estacion`: cuentas, sesión única y permisos de cada estación en la API.
- `pantalla-de-inicio-de-sesion`: inicio y cierre de sesión en el frontend, pantalla de cada estación y regreso al inicio de sesión cuando la sesión termina.

### Modified Capabilities

- `errores-de-la-api`: agrega los errores 401 y 403 al formato común. Una ruta que no existe solo responde 404 si hay sesión.
- `pantalla-de-caja`: la dirección raíz deja de llevar siempre a caja.
- `sincronizacion-de-pantallas`: una sesión terminada no se muestra como pérdida de conexión.

## Impact

- **Backend:** configuración de seguridad en el adaptador web. El dominio, la aplicación y la base de datos no cambian.
- **Frontend:** ruta `/login`, guardas e interceptor, y el encabezado de caja y cocina.
- **Dependencias:** `spring-boot-starter-security` en el backend. Ninguna nueva en el frontend.
- **Pruebas existentes:** las de la API tendrán que iniciar sesión, y las de las pantallas, simular la sesión.
- **Instalación:** hay que agregar las dos variables al `.env` antes de arrancar esta versión.
- **Documentación:** `README.md` explica las contraseñas y actualiza los ejemplos de la API. Se quita la advertencia de que no hay control de acceso.
