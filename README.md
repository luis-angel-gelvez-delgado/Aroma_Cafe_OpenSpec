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

Abre `.env` y cambia las dos contraseñas. Usa solo letras, números y guiones. Si el puerto 3306 ya está ocupado en tu equipo, cambia también `MYSQL_PORT`.

Levanta MySQL y espera a que esté listo:

```
docker compose up -d --wait
```

Para detenerlo sin perder los datos:

```
docker compose stop
```

MySQL toma las contraseñas del `.env` solo la primera vez que arranca. Si las cambias después, borra los datos con `docker compose down -v` y vuelve a levantarlo.

## 2. Backend

Con MySQL en marcha, arranca la API en http://localhost:8080. La primera vez tarda más, porque descarga Maven y las dependencias:

```
cd backend
./mvnw spring-boot:run
```

Al arrancar se aplican las migraciones pendientes de `backend/src/main/resources/db/migration`. Si la base de datos no responde o una migración falla, el backend no arranca. Se detiene con `Ctrl+C`.

http://localhost:8080/api/health responde `{"status":"UP"}` si el sistema y su base de datos están disponibles, y `{"status":"DOWN"}` con código 503 si no lo están.

Para ejecutar todas las pruebas:

```
cd backend
./mvnw verify
```

Las pruebas de integración levantan su propio MySQL con Testcontainers: necesitan Docker en marcha, pero no el `.env` ni la base de datos de desarrollo. `./mvnw test` ejecuta solo las que no necesitan Docker.

### API de pedidos

> **Advertencia:** la API aún no tiene control de acceso. Cualquiera que llegue a ella puede registrar, cobrar o cancelar pedidos, así que no uses el sistema en la cafetería hasta que exista el inicio de sesión por estación.

| Método y ruta | Cuerpo | Qué hace |
|---|---|---|
| `GET /api/catalogo` | | Productos, con sus tamaños, adicionales y precios |
| `POST /api/pedidos` | `cliente`, `modalidad`, `lineas` | Registra un pedido |
| `GET /api/pedidos?estado=EN_ESPERA` | | Lista los pedidos de uno o más estados activos, por orden de llegada |
| `GET /api/pedidos/{id}` | | Consulta un pedido |
| `PUT /api/pedidos/{id}` | `version`, `cliente`, `modalidad`, `lineas` | Edita un pedido en espera |
| `POST /api/pedidos/{id}/pagar` | `version`, `valorRecibido` | Registra el pago en efectivo y calcula el cambio |
| `POST /api/pedidos/{id}/cancelar` | `version` | Cancela un pedido en espera |
| `POST /api/pedidos/{id}/empezar` | `version` | Empieza a preparar un pedido pagado |
| `POST /api/pedidos/{id}/marcar-listo` | `version` | Marca como listo un pedido en preparación |
| `POST /api/pedidos/{id}/entregar` | `version` | Entrega un pedido listo |

`version` es la que trae el pedido al consultarlo. Si el pedido cambió desde entonces, la API responde 409 y hay que consultarlo de nuevo. Todos los errores incluyen un `codigo` estable y un `detail` en español.

Este ejemplo registra un latte de 13000 y lo paga con 20000. En PowerShell:

```powershell
$api = "http://localhost:8080/api/pedidos"
$pedido = Invoke-RestMethod $api -Method Post -ContentType "application/json" -Body '{"cliente": "Marta", "modalidad": "PARA_LLEVAR", "lineas": [{"productoId": 4, "tamano": "GRANDE", "adicionales": ["SHOT_EXTRA", "DESLACTOSADA"], "cantidad": 1}]}'
Invoke-RestMethod "$api/$($pedido.id)/pagar" -Method Post -ContentType "application/json" -Body '{"version": 0, "valorRecibido": 20000}'
```

En Git Bash, macOS o Linux, donde la cabecera `Location` de la primera respuesta da la dirección del pedido:

```bash
api=http://localhost:8080
pedido=$(curl -s -o /dev/null -w '%header{location}' -H 'Content-Type: application/json' -d '{"cliente": "Marta", "modalidad": "PARA_LLEVAR", "lineas": [{"productoId": 4, "tamano": "GRANDE", "adicionales": ["SHOT_EXTRA", "DESLACTOSADA"], "cantidad": 1}]}' $api/api/pedidos)
curl -H 'Content-Type: application/json' -d '{"version": 0, "valorRecibido": 20000}' $api$pedido/pagar
```

El pedido queda en `PAGADO`, con un cambio de 7000.

## 3. Frontend

Con el backend en marcha, instala las dependencias y arranca la aplicación:

```
cd frontend
npm ci
npm start
```

Abre la pantalla de cada estación:

| Dirección | Pantalla |
|---|---|
| http://localhost:4200/caja | Caja: registrar, editar, cancelar, cobrar y entregar pedidos. Pensada para PC. También se abre desde http://localhost:4200 |
| http://localhost:4200/cocina | Cocina: empezar los pedidos pagados y marcarlos como listos. Pensada para tablet |
| http://localhost:4200/estado | Muestra "Sistema disponible" si el backend y la base de datos responden |

Caja y cocina se actualizan solas cada 4 segundos y avisan si pierden la conexión con el backend.

> **Advertencia:** las pantallas aún no tienen control de acceso. Cualquiera puede abrir las dos, así que no uses el sistema en la cafetería hasta que exista el inicio de sesión por estación.

Las solicitudes a `/api` se redirigen a http://localhost:8080. La aplicación se detiene con `Ctrl+C`.

Para ejecutar las pruebas una sola vez y compilar:

```
cd frontend
npm test -- --watch=false
npm run build
```
