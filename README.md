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

## 3. Frontend

Con el backend en marcha, instala las dependencias y arranca la aplicación:

```
cd frontend
npm ci
npm start
```

Abre http://localhost:4200. La página de estado muestra "Sistema disponible" si el backend y la base de datos responden. Las solicitudes a `/api` se redirigen a http://localhost:8080. Se detiene con `Ctrl+C`.

Para ejecutar las pruebas una sola vez y compilar:

```
cd frontend
npm test -- --watch=false
npm run build
```
