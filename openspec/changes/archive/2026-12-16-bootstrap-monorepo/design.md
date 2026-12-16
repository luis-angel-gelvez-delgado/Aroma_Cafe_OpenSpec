# Design

## Context

El repositorio solo contiene la configuración de OpenSpec. La motivación está en proposal.md (Why) y el comportamiento esperado en `specs/estado-del-sistema/spec.md`.

Condiciones del equipo de desarrollo que influyen en el diseño (revisadas el 15/12/2026):

- Windows 11, con Java 21, Node.js 26 y Docker 29 instalados. Maven no está instalado.
- El repositorio está dentro de una carpeta sincronizada por OneDrive, en una ruta con espacios.

## Goals / Non-Goals

**Goals:**

- Que una persona con Java, Node.js y Docker levante todo siguiendo solo el `README.md`.
- Que las pruebas del backend usen un MySQL real sin depender del `.env` ni de la base de datos de desarrollo.
- Que la separación hexagonal se compruebe con una prueba automática.

**Non-Goals:**

- Crear tablas, entidades o casos de uso. Llegan con `pedidos-api`.
- Agregar Spring Security. Llega con `autenticacion-por-estacion`; incluirlo ahora bloquearía todos los endpoints sin aportar nada.
- Ejecutar el backend o el frontend dentro de Docker. Solo MySQL corre en un contenedor.

## Decisions

### 1. Estructura del repositorio

```
cafe-aroma-openspec/
  backend/             Maven, com.cafearoma
  frontend/            Angular
  openspec/
  docker-compose.yml   solo MySQL
  .env.example         se sube al repositorio
  .env                 no se sube
  README.md
```

Cada proyecto conserva su propia herramienta (Maven y npm), sin una herramienta de monorepo como Nx. Con dos proyectos no compensa.

### 2. Paquetes hexagonales, comprobados con ArchUnit

```
com.cafearoma
  dominio                          Java puro: sin Spring ni JPA
  aplicacion
    puerto.entrada                 casos de uso que ofrece el sistema
    puerto.salida                  lo que el sistema necesita de fuera
  adaptador
    entrada.web                    controladores REST
    salida.persistencia            entidades y repositorios JPA
  configuracion                    armado con Spring

  adaptador ---> aplicacion ---> dominio
```

Una prueba de ArchUnit falla si `dominio` depende de Spring, de `jakarta.persistence` o de las otras capas, o si `aplicacion` depende de `adaptador`. Como los paquetes empiezan vacíos, las reglas permiten conjuntos vacíos (`allowEmptyShould(true)`).

*Alternativa:* un módulo Maven por capa. Da la misma garantía, pero con más configuración de la que necesita un sistema de este tamaño.

### 3. Versiones

- **Spring Boot 4.1.x** (4.1.3 al escribir este documento). Administra las versiones de Flyway 12, Hibernate 7 y Testcontainers 2, que no se fijan aparte. Frente a Spring Boot 3 cambian algunas dependencias: se usan `spring-boot-starter-webmvc`, `spring-boot-starter-flyway` y `testcontainers-mysql`. Sin el starter de Flyway, las migraciones no se ejecutan al arrancar.
- **Angular 22**, la versión estable actual, con componentes standalone y su configuración de pruebas por defecto.
- **MySQL 8.4**, versión LTS, fijada en Docker Compose en lugar de `latest`.
- **Maven Wrapper**, para no exigir una instalación de Maven.

### 4. Estado del sistema con Spring Boot Actuator

Actuator ya comprueba la base de datos y responde 200 o 503, así que no se escribe un controlador propio. Configuración:

- `management.endpoints.web.base-path=/api`, para que quede en `/api/health` junto al resto de la API.
- Solo se expone `health`, sin detalles (`show-details=never`) y sin la página de descubrimiento.
- `spring.datasource.hikari.connection-timeout=3000`. El valor por defecto es de 30 segundos e incumpliría el máximo de 5 segundos de la spec.

*Alternativa:* un endpoint propio con puerto y adaptador. Serviría como ejemplo de la arquitectura, pero duplicaría lo que Actuator ya hace.

### 5. Un solo `.env` para Docker Compose y el backend

Docker Compose lee el `.env` de la raíz automáticamente. El backend lo importa con `spring.config.import=optional:file:../.env[.properties]`, ejecutándose desde `backend/`. Las variables de entorno del sistema tienen prioridad sobre el archivo.

- Variables: `MYSQL_DATABASE`, `MYSQL_USER`, `MYSQL_PASSWORD`, `MYSQL_ROOT_PASSWORD` y `MYSQL_PORT`.
- El archivo es opcional para que las pruebas funcionen sin él. Si faltan las credenciales al ejecutar la aplicación, la conexión falla y el backend no arranca.
- Docker Compose marca las variables como obligatorias (`${VAR:?mensaje}`).
- MySQL se publica solo en `127.0.0.1` y guarda sus datos en un volumen con nombre, fuera de OneDrive.

*Alternativa:* un `application-local.yml` ignorado por Git. Obligaría a mantener las credenciales en dos lugares.

### 6. Flyway es el único que modifica el esquema

Las migraciones van en `backend/src/main/resources/db/migration`. Hibernate solo valida (`ddl-auto=validate`). Este cambio no incluye ninguna migración, porque todavía no hay tablas: la `V1` será de `pedidos-api`. Para comprobar el mecanismo, las pruebas usan migraciones propias en `src/test/resources`, una válida y otra con error.

*Alternativa:* una tabla de ejemplo en `V1`. Quedaría para siempre en el historial de migraciones sin servir para nada.

### 7. Pruebas de integración con Testcontainers

Las pruebas levantan un MySQL 8.4 desechable. H2 sería más rápido, pero su SQL difiere del de MySQL y podría ocultar errores en las migraciones.

### 8. Frontend y backend en el mismo origen

En desarrollo, el servidor de Angular redirige `/api` a `http://localhost:8080`. El navegador ve un solo origen, así que no hace falta CORS y la cookie de sesión funcionará sin configuración especial cuando llegue la autenticación.

La página de estado vive en `/estado`. La raíz redirige allí de forma provisional, hasta que `pantallas-caja-cocina` defina la entrada. Cualquier respuesta distinta de 200 con `status: UP`, incluidos los errores de red, se muestra como "Sistema no disponible".

## Risks / Trade-offs

- **[OneDrive sincroniza `node_modules/` y `target/`, lo que puede bloquear archivos y hacer lentas las compilaciones]** → Recomendar en el `README.md` clonar el repositorio fuera de OneDrive.
- **[El soporte gratuito de Spring Boot 4.1 termina el 31/07/2027]** → Planear el paso a una versión 4.x posterior antes de esa fecha.
- **[Muchos ejemplos publicados son para Spring Boot 3 y usan dependencias o paquetes que cambiaron]** → Seguir la documentación de la versión 4.1 y comprobar con las pruebas de integración que las migraciones se aplican.
- **[Las pruebas de integración necesitan Docker en marcha]** → Indicarlo en los requisitos del `README.md`.
- **[El puerto 3306 puede estar ocupado por otro MySQL]** → `MYSQL_PORT` permite cambiarlo sin tocar el código.
- **[Docker Compose y Spring interpretan distinto caracteres como `$`, `#` o `\` en el `.env`]** → Indicar en `.env.example` que las contraseñas usen solo letras, números y guiones.
