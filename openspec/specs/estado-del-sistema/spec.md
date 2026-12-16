# estado-del-sistema Specification

## Purpose

Permite saber si el sistema de Café Aroma y su base de datos están disponibles, y garantiza que el sistema solo arranque cuando puede trabajar con una base de datos en la versión correcta.

## Requirements

### Requirement: Consulta del estado por la API
La API SHALL exponer `GET /api/health`, que indica si el sistema puede atender solicitudes, incluida su conexión con la base de datos.

#### Scenario: Sistema disponible
- **WHEN** se consulta `GET /api/health` y la base de datos responde
- **THEN** la API responde con código 200 y un cuerpo JSON con `status` igual a `UP`

#### Scenario: Base de datos detenida
- **WHEN** la base de datos se detiene con el backend en marcha y se consulta `GET /api/health`
- **THEN** la API responde en un máximo de 5 segundos con código 503 y `status` igual a `DOWN`

#### Scenario: La base de datos se recupera
- **WHEN** la base de datos vuelve a estar disponible y se consulta de nuevo `GET /api/health`
- **THEN** la API responde con código 200 y `status` igual a `UP`, sin reiniciar el backend

### Requirement: Respuesta de estado sin datos internos
La respuesta de `GET /api/health` MUST NOT revelar detalles internos, como credenciales, direcciones de conexión, versiones o mensajes de error.

#### Scenario: Consulta con la base de datos detenida
- **WHEN** se consulta `GET /api/health` con la base de datos detenida
- **THEN** el cuerpo indica que el sistema no está disponible sin explicar la causa técnica

### Requirement: Arranque con base de datos actualizada
Al arrancar, el backend SHALL aplicar las migraciones pendientes antes de atender solicitudes, y MUST NOT quedar en marcha si no puede conectarse a la base de datos o si una migración falla.

#### Scenario: Hay migraciones pendientes
- **WHEN** el backend arranca y existen migraciones sin aplicar
- **THEN** las aplica en orden y después empieza a atender solicitudes

#### Scenario: No hay migraciones pendientes
- **WHEN** el backend arranca con la base de datos al día
- **THEN** empieza a atender solicitudes sin modificar el esquema

#### Scenario: Una migración falla
- **WHEN** el backend arranca y una migración produce un error
- **THEN** el arranque termina con error y el backend no atiende solicitudes

#### Scenario: Base de datos no accesible al arrancar
- **WHEN** el backend arranca y no puede conectarse a la base de datos, porque está detenida o las credenciales no son válidas
- **THEN** el arranque termina con error y el backend no atiende solicitudes

### Requirement: Página de estado en el frontend
El frontend SHALL ofrecer una página que consulta el estado del sistema al abrirse y muestra el resultado en español.

#### Scenario: Consulta en curso
- **WHEN** se abre la página de estado y todavía no hay respuesta
- **THEN** se muestra que se está comprobando el sistema

#### Scenario: Sistema disponible
- **WHEN** se abre la página de estado y la API informa que el sistema está disponible
- **THEN** se muestra "Sistema disponible"

#### Scenario: Base de datos detenida
- **WHEN** se abre la página de estado y la API informa que el sistema no está disponible
- **THEN** se muestra "Sistema no disponible"

#### Scenario: Backend sin respuesta
- **WHEN** se abre la página de estado y el backend está detenido
- **THEN** se muestra "Sistema no disponible"
