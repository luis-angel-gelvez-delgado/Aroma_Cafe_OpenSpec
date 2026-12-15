# Proposal

## Why

Café Aroma toma hoy los pedidos de mostrador en un cuaderno y el repositorio todavía no tiene código. Antes de construir las reglas de negocio hace falta una base que arranque, se conecte a la base de datos y se pueda probar, para que los cambios siguientes traten solo de pedidos y no de infraestructura.

## What Changes

- Se crea `backend/`: API REST en Java 21 y Spring Boot 4.1, con los paquetes de la arquitectura hexagonal y una prueba que impide que el dominio dependa de Spring.
- Se crea `frontend/`: aplicación Angular que se comunica con el backend.
- MySQL se levanta con Docker Compose y toma las credenciales de un archivo `.env` que no se sube al repositorio.
- El esquema de la base de datos se versiona con migraciones que se aplican al arrancar el backend.
- La API informa si el sistema y su base de datos están disponibles, y el frontend muestra ese resultado en una página de estado.
- Un `README.md` explica cómo levantar y probar el proyecto desde cero.

### Fuera del alcance

Lo cubren los cambios siguientes, en este orden. El detalle está en `docs/alcance-v1.md`:

1. `pedidos-api`: catálogo, pedidos, precios, pago y estados, solo en el backend. Incluye las primeras tablas.
2. `pantallas-caja-cocina`: pantallas de trabajo de caja y cocina.
3. `autenticacion-por-estacion`: inicio de sesión y permisos. Hasta entonces la API no tiene control de acceso y el sistema no debe usarse fuera del equipo de desarrollo.
4. `historial-de-pedidos`: consulta, filtros y detalle de pedidos.

Tampoco se incluyen el despliegue a producción, la integración continua ni las copias de seguridad.

## Capabilities

### New Capabilities

- `estado-del-sistema`: permite saber si el sistema y su base de datos están disponibles, y define con qué condiciones puede arrancar.

### Modified Capabilities

Ninguna.

## Impact

- **Código:** carpetas nuevas `backend/` y `frontend/`. En la raíz, `docker-compose.yml`, `.env.example`, `.gitignore`, `.gitattributes` y `README.md`.
- **API:** un endpoint nuevo, `GET /api/health`.
- **Dependencias:** Spring Boot 4.1, Spring Data JPA, Flyway, Testcontainers, ArchUnit, Angular y MySQL.
- **Equipo de desarrollo:** requiere Java 21, Node.js y Docker. Maven no se instala aparte, porque el proyecto incluye Maven Wrapper.
