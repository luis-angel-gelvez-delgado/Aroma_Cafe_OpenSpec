# Café Aroma

Sistema para registrar los pedidos de mostrador de Café Aroma, cobrarlos en efectivo y seguir su estado hasta la entrega. El alcance de la primera versión está en [docs/alcance-v1.md](docs/alcance-v1.md).

| Carpeta | Contenido |
|---|---|
| `backend/` | API REST con Java 21 y Spring Boot |
| `frontend/` | Aplicación web con Angular |
| `openspec/` | Especificaciones y cambios del proyecto |

## Requisitos

- Java 21, con `JAVA_HOME` apuntando a esa instalación
- Node.js 26 o posterior (también sirven 22.22.3+ y 24.15+)
- Docker en marcha, con Docker Compose

No hace falta instalar Maven: el proyecto incluye Maven Wrapper.

Clona el repositorio fuera de OneDrive o de cualquier carpeta sincronizada. La sincronización de `node_modules/` y `target/` puede bloquear archivos y hacer lentas las compilaciones.

Los comandos de esta guía funcionan en PowerShell, Git Bash, macOS y Linux. Cada bloque empieza en la raíz del repositorio.

## 1. Base de datos

Crea tu archivo `.env` a partir del ejemplo:

```
cp .env.example .env
```

Abre `.env` y cambia las contraseñas de MySQL. Después escribe las de las estaciones, `CAJA_PASSWORD` y `COCINA_PASSWORD`, que vienen vacías y deben tener entre 8 y 72 caracteres. En todas usa solo letras sin tildes ni ñ, números y guiones. Si el puerto 3306 ya está ocupado en tu equipo, cambia también `MYSQL_PORT`.

Levanta MySQL y espera a que esté listo:

```
docker compose up -d --wait
```

Para detenerlo sin perder los datos:

```
docker compose stop
```

MySQL toma sus contraseñas del `.env` solo la primera vez que arranca. Si las cambias después, borra los datos con `docker compose down -v` y vuelve a levantarlo.

## 2. Backend

Con MySQL en marcha, arranca la API en http://localhost:8080. La primera vez tarda más, porque descarga Maven y las dependencias:

```
cd backend
./mvnw spring-boot:run
```

Al arrancar se aplican las migraciones pendientes de `backend/src/main/resources/db/migration`. Si la base de datos no responde, una migración falla o la contraseña de una estación falta o no es válida, el backend no arranca. Se detiene con `Ctrl+C`.

Para cambiar la contraseña de caja o de cocina, edita `.env` y reinicia el backend. Al reiniciarlo se cierran las dos sesiones, así que conviene hacerlo fuera del horario de atención.

http://localhost:8080/api/health responde `{"status":"UP"}` si el sistema y su base de datos están disponibles, y `{"status":"DOWN"}` con código 503 si no lo están.

Para ejecutar todas las pruebas:

```
cd backend
./mvnw verify
```

Las pruebas de integración levantan su propio MySQL con Testcontainers: necesitan Docker en marcha, pero no el `.env` ni la base de datos de desarrollo. `./mvnw test` ejecuta solo las que no necesitan Docker.

> **Advertencia:** sin HTTPS, las contraseñas y la sesión viajan legibles por la red. Mientras todo se abra en el mismo equipo no hay riesgo, pero antes de usar el sistema desde una tablet hay que publicarlo con HTTPS o en una red aislada.

### Sesión

Caja y cocina son las dos únicas cuentas. Cada una admite una sola sesión: iniciarla en otro equipo cierra la anterior. También termina tras 12 horas sin solicitudes o al reiniciar el backend.

| Método y ruta | Cuerpo | Qué hace |
|---|---|---|
| `GET /api/sesion` | | Devuelve la `estacion` de la sesión, o `null` si no hay una, y entrega el token |
| `POST /api/sesion` | `cuenta` (`CAJA` o `COCINA`) y `clave`, como formulario | Inicia la sesión |
| `DELETE /api/sesion` | | Cierra la sesión |

La sesión viaja en una cookie. Toda solicitud que modifica datos, incluidos el inicio y el cierre de sesión, debe llevar además la cabecera `X-XSRF-TOKEN` con el valor de la cookie `XSRF-TOKEN`. Ese valor cambia al iniciar la sesión.

### API de pedidos

| Método y ruta | Estación | Cuerpo | Qué hace |
|---|---|---|---|
| `GET /api/catalogo` | Ambas | | Productos, con sus tamaños, adicionales y precios |
| `POST /api/pedidos` | Caja | `cliente`, `modalidad`, `lineas` | Registra un pedido |
| `GET /api/pedidos?estado=EN_ESPERA` | Ambas | | Lista los pedidos de uno o más estados activos, por orden de llegada |
| `GET /api/pedidos/historial?desde=2026-12-01&hasta=2026-12-31` | Ambas | | Busca pedidos de cualquier estado, del más reciente al más antiguo, 20 por página |
| `GET /api/pedidos/{id}` | Ambas | | Consulta un pedido |
| `PUT /api/pedidos/{id}` | Caja | `version`, `cliente`, `modalidad`, `lineas` | Edita un pedido en espera |
| `POST /api/pedidos/{id}/pagar` | Caja | `version`, `valorRecibido` | Registra el pago en efectivo y calcula el cambio |
| `POST /api/pedidos/{id}/cancelar` | Caja | `version` | Cancela un pedido en espera |
| `POST /api/pedidos/{id}/empezar` | Cocina | `version` | Empieza a preparar un pedido pagado |
| `POST /api/pedidos/{id}/marcar-listo` | Cocina | `version` | Marca como listo un pedido en preparación |
| `POST /api/pedidos/{id}/entregar` | Caja | `version` | Entrega un pedido listo |

El historial exige `desde` y `hasta`, que se comparan con la fecha de registro en Colombia e incluyen los dos días. También acepta `estado`, `cliente` (parte del nombre, sin distinguir mayúsculas, tildes ni la ñ) y `pagina`, que empieza en 1. Por ejemplo, `GET /api/pedidos/historial?desde=2026-12-01&hasta=2026-12-31&estado=ENTREGADO&cliente=marta&pagina=1`. Responde `pedidos`, `pagina`, `totalDePaginas` y `totalDePedidos`.

`version` es la que trae el pedido al consultarlo. Si el pedido cambió desde entonces, la API responde 409 y hay que consultarlo de nuevo. Sin una sesión responde 401, y 403 si la acción es de la otra estación o falta el token. Todos los errores incluyen un `codigo` estable y un `detail` en español.

Este ejemplo inicia sesión como caja con la contraseña del `.env`, registra un latte de 13000 y lo paga con 20000. Si la pantalla de caja está abierta, su sesión se cierra. En PowerShell:

```powershell
$api = "http://localhost:8080/api"
$clave = (Select-String -Path .env -Pattern '^CAJA_PASSWORD=(.*)$').Matches[0].Groups[1].Value
function Get-Token { @{ "X-XSRF-TOKEN" = $sesion.Cookies.GetCookies($api)["XSRF-TOKEN"].Value } }

Invoke-RestMethod "$api/sesion" -SessionVariable sesion | Out-Null
Invoke-RestMethod "$api/sesion" -Method Post -WebSession $sesion -Headers (Get-Token) -Body @{ cuenta = "CAJA"; clave = $clave } | Out-Null
$pedido = Invoke-RestMethod "$api/pedidos" -Method Post -WebSession $sesion -Headers (Get-Token) -ContentType "application/json" -Body '{"cliente": "Marta", "modalidad": "PARA_LLEVAR", "lineas": [{"productoId": 4, "tamano": "GRANDE", "adicionales": ["SHOT_EXTRA", "DESLACTOSADA"], "cantidad": 1}]}'
Invoke-RestMethod "$api/pedidos/$($pedido.id)/pagar" -Method Post -WebSession $sesion -Headers (Get-Token) -ContentType "application/json" -Body '{"version": 0, "valorRecibido": 20000}'
```

En Git Bash, macOS o Linux, donde la cabecera `Location` de la respuesta al registro da la dirección del pedido:

```bash
api=http://localhost:8080
clave=$(sed -n 's/^CAJA_PASSWORD=//p' .env | tr -d '\r')
cookies=$(mktemp)
solicitar() { curl -s -b "$cookies" -c "$cookies" -H "X-XSRF-TOKEN: $(awk '$6 == "XSRF-TOKEN" { print $7 }' "$cookies")" "$@"; }

solicitar $api/api/sesion
solicitar -d cuenta=CAJA -d "clave=$clave" $api/api/sesion
pedido=$(solicitar -o /dev/null -w '%header{location}' -H 'Content-Type: application/json' -d '{"cliente": "Marta", "modalidad": "PARA_LLEVAR", "lineas": [{"productoId": 4, "tamano": "GRANDE", "adicionales": ["SHOT_EXTRA", "DESLACTOSADA"], "cantidad": 1}]}' $api/api/pedidos)
solicitar -H 'Content-Type: application/json' -d '{"version": 0, "valorRecibido": 20000}' $api$pedido/pagar
```

El pedido queda en `PAGADO`, con un cambio de 7000.

## 3. Frontend

Con el backend en marcha, instala las dependencias y arranca la aplicación:

```
cd frontend
npm ci
npm start
```

Abre http://localhost:4200, elige la estación y escribe su contraseña, la misma del `.env`. Cada estación entra directo a su pantalla y no puede abrir la de la otra. El historial se abre desde las dos:

| Dirección | Pantalla |
|---|---|
| http://localhost:4200/login | Inicio de sesión. Con una sesión activa, lleva a la pantalla de la estación |
| http://localhost:4200/caja | Caja: registrar, editar, cancelar, cobrar y entregar pedidos. Pensada para PC |
| http://localhost:4200/cocina | Cocina: empezar los pedidos pagados y marcarlos como listos. Pensada para tablet |
| http://localhost:4200/historial | Historial de pedidos, para las dos estaciones y solo de consulta. Se abre con los pedidos de hoy |
| http://localhost:4200/estado | Muestra "Sistema disponible" si el backend y la base de datos responden. No necesita sesión |

Todas las pestañas de un navegador comparten la sesión. Para probar las dos estaciones en un mismo PC, abre una en una ventana normal y la otra en una ventana privada.

Caja y cocina se actualizan solas cada 4 segundos y avisan si pierden la conexión con el backend. Si la sesión termina, vuelven al inicio de sesión e indican por qué. "Cerrar sesión" e "Historial" piden confirmación solo si en caja hay un pedido nuevo a medio armar.

El historial permite filtrar por fechas, estado y cliente, y "Ver detalle" muestra los productos, los precios y el pago de cada pedido. No se actualiza solo: para ver los cambios recientes hay que pulsar "Buscar".

Las solicitudes a `/api` se redirigen a http://localhost:8080. La aplicación se detiene con `Ctrl+C`.

Para ejecutar las pruebas una sola vez y compilar:

```
cd frontend
npm test -- --watch=false
npm run build
```
