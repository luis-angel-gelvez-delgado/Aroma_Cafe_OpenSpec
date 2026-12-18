# sincronizacion-de-pantallas Specification

## Purpose

Mantiene las pantallas de trabajo al día con lo que hacen las demás estaciones, evita que una acción se envíe dos veces y explica al usuario qué pasó cuando un pedido cambió o el sistema no responde.

## Requirements

### Requirement: Actualización automática
Las pantallas de caja y cocina SHALL consultar sus pedidos al abrirse y repetir la consulta entre 3 y 5 segundos después de terminar la anterior, sin intervención del usuario. Dos consultas automáticas de una misma pantalla MUST NOT coincidir.

#### Scenario: Cambio hecho en la otra estación
- **WHEN** la otra estación cambia el estado de un pedido
- **THEN** la pantalla lo refleja en la siguiente actualización, sin recargar la página

#### Scenario: Primera consulta en curso
- **WHEN** se abre la pantalla y todavía no hay respuesta
- **THEN** se indica que los pedidos se están cargando, en lugar de decir que no hay pedidos

#### Scenario: Respuesta lenta
- **WHEN** una consulta tarda más de 5 segundos
- **THEN** la siguiente no empieza hasta que termine la anterior

#### Scenario: La pantalla vuelve a estar visible
- **WHEN** la tablet se desbloquea o se vuelve a la pestaña
- **THEN** la pantalla consulta los pedidos de inmediato

#### Scenario: Pantalla cerrada
- **WHEN** se sale de la pantalla
- **THEN** dejan de hacerse consultas

### Requirement: Datos atrasados descartados
Una actualización automática pedida antes de que terminara una acción MUST NOT reemplazar el resultado de esa acción.

#### Scenario: Consulta anterior a la acción
- **WHEN** se pide una actualización, se entrega un pedido y después llega la respuesta de esa actualización, que aún incluye el pedido
- **THEN** el pedido entregado no reaparece en la pantalla

### Requirement: Pérdida de conexión
Si una actualización falla, la pantalla SHALL conservar los últimos pedidos mostrados, avisar que pueden estar desactualizados y seguir intentándolo. El aviso SHALL desaparecer cuando una actualización termine bien. Una respuesta 401 no es una pérdida de conexión: la pantalla SHALL dejar de consultar, sin mostrar este aviso.

#### Scenario: El sistema deja de responder
- **WHEN** una actualización falla o pasa 10 segundos sin respuesta
- **THEN** los pedidos siguen a la vista, con un aviso de que no hay conexión con el sistema

#### Scenario: El sistema se recupera
- **WHEN** el sistema vuelve a responder
- **THEN** la pantalla se actualiza sola y el aviso desaparece

#### Scenario: La sesión terminó
- **WHEN** una actualización recibe una respuesta 401
- **THEN** no se muestra el aviso de conexión ni se envían más consultas desde esa pantalla

### Requirement: Un solo envío por acción
Mientras una petición que registra o cambia un pedido esté en curso, la pantalla SHALL desactivar todos los botones que envían una. Los botones SHALL activarse de nuevo al terminar, tanto si la acción se aplica como si falla, después de la pausa cuando corresponda. Las actualizaciones automáticas MUST NOT desactivar botones.

#### Scenario: Doble clic
- **WHEN** se hace doble clic en "Registrar pedido", "Confirmar pago", "Entregar", "Empezar" o en otro botón que envía una petición
- **THEN** se envía una sola solicitud

#### Scenario: Acción fallida
- **WHEN** una acción termina en error o pasa 10 segundos sin respuesta
- **THEN** los botones se activan de nuevo y se puede repetir la acción

#### Scenario: Actualización automática en curso
- **WHEN** hay una actualización automática en curso y ninguna acción
- **THEN** los botones siguen activos

### Requirement: Pausa después de una acción aplicada o en conflicto
Los botones que envían una petición SHALL seguir desactivados durante 1 segundo después de que una acción se aplique, o de que termine la recarga del pedido tras un 409, para que un doble toque no ejecute la acción que aparece en el mismo lugar.

#### Scenario: Doble toque en "Empezar"
- **WHEN** se toca dos veces seguidas "Empezar" y la API responde antes del segundo toque
- **THEN** el pedido queda en `EN_PREPARACION` y no se marca como listo

#### Scenario: Doble toque en "Listo"
- **WHEN** se toca dos veces seguidas "Listo", el pedido sale de la cola y el siguiente ocupa su lugar
- **THEN** el pedido siguiente no cambia

#### Scenario: Doble toque con un conflicto
- **WHEN** se toca dos veces seguidas "Empezar", la API responde 409 porque otra tablet ya empezó el pedido, y la recarga termina antes del segundo toque
- **THEN** el pedido sigue en `EN_PREPARACION` y no se marca como listo

### Requirement: Conflicto al cambiar un pedido
Si la API responde 409, la pantalla SHALL recargar ese pedido, mostrarlo como está ahora y avisar al usuario con su número y su estado actual. MUST NOT repetir la acción por su cuenta.

#### Scenario: El pedido cambió y sigue en la pantalla
- **WHEN** una acción recibe 409 y el pedido recargado sigue en un estado que la pantalla muestra
- **THEN** la pantalla muestra sus datos y acciones actuales, y avisa que el pedido cambió

#### Scenario: El pedido ya no corresponde a la pantalla
- **WHEN** una acción recibe 409 y el pedido recargado está en un estado que la pantalla no muestra
- **THEN** el pedido desaparece de la pantalla y el aviso indica su número y su estado actual

#### Scenario: No se puede recargar el pedido
- **WHEN** una acción recibe 409 y la recarga del pedido falla
- **THEN** se avisa que el pedido cambió y que no se pudo recargar, y la siguiente actualización automática lo corrige

### Requirement: Avisos de error
La pantalla SHALL mostrar los errores en español, con el mensaje de la API cuando exista y uno propio cuando no haya respuesta. El aviso SHALL permanecer hasta que el usuario lo cierre o empiece otra acción, y SHALL anunciarse a los lectores de pantalla.

#### Scenario: Error con mensaje de la API
- **WHEN** una acción recibe un error con `detail`
- **THEN** se muestra ese `detail`

#### Scenario: Acción sin respuesta
- **WHEN** una acción sobre un pedido existente no recibe respuesta
- **THEN** la pantalla recarga el pedido y avisa que no se pudo confirmar la acción y en qué estado está el pedido, o que tampoco se pudo recargar

#### Scenario: Actualización automática con un aviso abierto
- **WHEN** hay un aviso abierto y la pantalla se actualiza sola
- **THEN** el aviso sigue visible

### Requirement: Pedidos de otra fecha
En las pantallas de caja y cocina, todo pedido cuya fecha no sea la del día en Colombia SHALL mostrar su fecha junto al número, sin depender de la zona horaria del dispositivo.

#### Scenario: Pedido de un día anterior
- **WHEN** el 17/12/2026 se muestra el pedido número 7 del 16/12/2026
- **THEN** se ve el número 7 junto con la fecha 16/12/2026

#### Scenario: Pedido del día
- **WHEN** caja o cocina muestra un pedido registrado hoy
- **THEN** se ve solo su número

#### Scenario: Dispositivo con otra zona horaria
- **WHEN** en Colombia es 16/12/2026 a las 22:00, el dispositivo está en una zona donde ya es 17/12/2026 y se muestra un pedido del 16/12/2026
- **THEN** se ve solo su número
