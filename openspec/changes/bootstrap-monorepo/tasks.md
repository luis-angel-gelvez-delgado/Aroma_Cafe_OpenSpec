# Tasks

## 1. Raíz del repositorio y base de datos

- [x] 1.1 Crear `.gitignore` (incluye `.env`, `target/`, `node_modules/`, `dist/` y `.angular/`) y `.gitattributes` (finales de línea LF para `mvnw`). Verificar con `git check-ignore .env backend/target frontend/node_modules` que los tres se ignoran.
- [x] 1.2 Crear `docker-compose.yml` con MySQL 8.4, volumen con nombre, healthcheck, puerto publicado solo en `127.0.0.1` y variables obligatorias, junto con `.env.example` sin credenciales reales. Verificar que `docker compose config` falla con un mensaje claro sin `.env` y que, con él, `docker compose up -d --wait` deja el contenedor en estado `healthy`.
- [x] 1.3 Crear `README.md` con los requisitos (Java 21, Node.js, Docker), la recomendación de clonar fuera de OneDrive y los pasos para crear el `.env` y levantar MySQL. Verificar ejecutando esos comandos tal como están escritos.

## 2. Backend

- [x] 2.1 Crear el proyecto `backend/` con Java 21, Spring Boot 4.1.x, Maven Wrapper y las dependencias Web MVC, Data JPA, Actuator, Flyway (su starter y el soporte para MySQL), driver de MySQL, Testcontainers 2 y ArchUnit. Verificar que `./mvnw -v` usa Java 21 y que `./mvnw compile` termina sin errores.
- [x] 2.2 Crear los paquetes hexagonales de la decisión 2 del diseño y la prueba de ArchUnit con sus reglas. Verificar que la prueba pasa y que falla al agregar temporalmente una clase de `dominio` que use Spring.
- [x] 2.3 Configurar la conexión a MySQL desde `../.env`, `ddl-auto=validate`, Flyway y el límite de 3 segundos para obtener conexión. Verificar que `./mvnw spring-boot:run` arranca contra el MySQL de Docker Compose y que no hay credenciales en los archivos versionados.
- [x] 2.4 Agregar pruebas de integración del arranque con Testcontainers y migraciones de prueba: una migración pendiente se aplica, un segundo arranque no cambia el esquema, una migración con error impide arrancar y una base de datos inaccesible también. Verificar que pasan con `./mvnw verify` sin que exista `.env`.
- [x] 2.5 Exponer `GET /api/health` con Actuator, sin detalles y sin ningún otro endpoint de gestión. Verificar con pruebas de integración que responde 200 y `UP` con la base de datos activa, 503 y `DOWN` en menos de 5 segundos al detenerla, 200 de nuevo al recuperarla, y que el cuerpo no contiene datos internos.
- [x] 2.6 Agregar al `README.md` cómo ejecutar y probar el backend. Verificar ejecutando esos comandos tal como están escritos.

## 3. Frontend

- [x] 3.1 Crear el proyecto `frontend/` con Angular 22, rutas y sin renderizado en servidor ni repositorio Git propio. Verificar que `npm run build` y `npm test -- --watch=false` terminan sin errores.
- [x] 3.2 Configurar el servidor de desarrollo para redirigir `/api` a `http://localhost:8080`. Verificar que, con el backend en marcha, `http://localhost:4200/api/health` responde 200.
- [x] 3.3 Crear el servicio que consulta `/api/health` y considera disponible solo una respuesta 200 con `status: UP`. Verificar con pruebas de Angular los casos 200 `UP`, 503 `DOWN` y error de red.
- [x] 3.4 Crear la página `/estado` con los textos de la spec y la redirección provisional desde la raíz. Verificar con pruebas de Angular los tres estados visibles: comprobando, "Sistema disponible" y "Sistema no disponible".
- [x] 3.5 Agregar al `README.md` cómo ejecutar y probar el frontend. Verificar ejecutando esos comandos tal como están escritos.

## 4. Verificación integral y entrega

- [x] 4.1 Levantar todo siguiendo solo el `README.md` y comprobar en el navegador que `/estado` muestra "Sistema disponible" y, al recargar, "Sistema no disponible" tanto con MySQL detenido como con el backend detenido.
- [x] 4.2 Ejecutar `./mvnw verify`, `npm test -- --watch=false`, `npm run build` y `openspec validate bootstrap-monorepo --strict`. Verificar que todos terminan sin errores.
- [x] 4.3 Revisar con `git status` que no se incluyan `.env` ni archivos generados, y hacer el commit `feat: crear la base del monorepo con backend, frontend y MySQL`. Verificar con `git show --stat` que contiene solo los archivos esperados.
