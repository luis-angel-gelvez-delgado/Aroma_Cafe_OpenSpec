# seguimiento-de-pedidos Specification

## Purpose

Controla el recorrido de cada pedido desde que se registra hasta que se entrega o se cancela, evita que dos acciones simultáneas se pisen y ofrece a cada estación la lista de pedidos que debe atender.

## Requirements

### Requirement: Transiciones permitidas
El sistema SHALL cambiar el estado de un pedido solo mediante las acciones siguientes, cada una con su propio endpoint `POST /api/pedidos/{id}/{acción}`. Una acción aplicada responde con código 200 y el pedido actualizado.

#### Scenario: Acción desde su estado de origen
- **WHEN** se ejecuta una acción sobre un pedido que está en su estado de origen
- **THEN** la API responde con código 200 y el pedido en el estado de destino:

| Acción | Estado de origen | Estado de destino |
|---|---|---|
| `pagar` | `EN_ESPERA` | `PAGADO` |
| `cancelar` | `EN_ESPERA` | `CANCELADO` |
| `empezar` | `PAGADO` | `EN_PREPARACION` |
| `marcar-listo` | `EN_PREPARACION` | `LISTO_PARA_RECOGER` |
| `entregar` | `LISTO_PARA_RECOGER` | `ENTREGADO` |

#### Scenario: Recorrido completo
- **WHEN** un pedido se registra, se paga, se empieza, se marca listo y se entrega
- **THEN** termina en `ENTREGADO` y conserva sus líneas, su total y su pago

### Requirement: Rechazo de transiciones no permitidas
El sistema SHALL rechazar con código 409 toda acción sobre un pedido que no esté en el estado de origen de esa acción, sin modificarlo. Ningún pedido retrocede ni se salta un estado.

#### Scenario: Preparar sin pago
- **WHEN** se intenta empezar un pedido en `EN_ESPERA`
- **THEN** la API responde con código 409 y el pedido sigue en `EN_ESPERA`

#### Scenario: Cancelar un pedido pagado
- **WHEN** se intenta cancelar un pedido en `PAGADO`
- **THEN** la API responde con código 409 y el pedido sigue en `PAGADO`

#### Scenario: Estados finales
- **WHEN** se intenta cualquier acción sobre un pedido en `ENTREGADO` o `CANCELADO`
- **THEN** la API responde con código 409 y el pedido no cambia

#### Scenario: Acción sobre un pedido inexistente
- **WHEN** se ejecuta una acción sobre un identificador que no existe
- **THEN** la API responde con código 404

### Requirement: Conservación de los pedidos cancelados
El sistema SHALL conservar los pedidos cancelados con todos sus datos.

#### Scenario: Consulta de un pedido cancelado
- **WHEN** se cancela un pedido y después se consulta por su identificador
- **THEN** la API responde con código 200 y el pedido en `CANCELADO`, con su número, cliente, líneas y total

### Requirement: Versión obligatoria al modificar
Cada pedido SHALL incluir una versión que cambia con cada modificación. La edición y todas las acciones MUST recibir la versión que el solicitante consultó, y el sistema SHALL rechazarlas con código 409 si el pedido cambió desde entonces.

#### Scenario: Versión vigente
- **WHEN** se edita un pedido con su versión vigente
- **THEN** el cambio se aplica y la respuesta incluye la versión nueva

#### Scenario: Versión desactualizada
- **WHEN** dos solicitantes consultan el mismo pedido en espera, uno lo edita y el otro intenta pagarlo con la versión que consultó antes
- **THEN** el pago se rechaza con código 409 y el pedido conserva la edición, en `EN_ESPERA`

#### Scenario: Edición que solo cambia las líneas
- **WHEN** se edita un pedido cambiando solo un producto por otro del mismo precio
- **THEN** la versión del pedido también cambia

#### Scenario: Solicitud sin versión
- **WHEN** se envía una edición o una acción sin la versión
- **THEN** la API responde con código 400 y el pedido no cambia

### Requirement: Acciones simultáneas
Si varias acciones sobre el mismo pedido llegan a la vez, el sistema SHALL aplicar solo una y rechazar las demás con código 409, sin dejar datos mezclados.

#### Scenario: Pagar y cancelar a la vez
- **WHEN** llegan al mismo tiempo un pago y una cancelación del mismo pedido con la misma versión
- **THEN** una se aplica, la otra recibe código 409 y el pedido queda `PAGADO` con pago o `CANCELADO` sin pago

#### Scenario: Dos ediciones a la vez
- **WHEN** llegan al mismo tiempo dos ediciones del mismo pedido con la misma versión
- **THEN** una se aplica, la otra recibe código 409 y el pedido contiene solo las líneas de la edición aplicada

#### Scenario: Doble clic en una acción
- **WHEN** llega dos veces al mismo tiempo la misma acción con la misma versión
- **THEN** se aplica una sola vez y la otra recibe código 409

### Requirement: Listado de pedidos activos
La API SHALL listar con `GET /api/pedidos?estado=...` los pedidos completos de uno o más estados activos: `EN_ESPERA`, `PAGADO`, `EN_PREPARACION` y `LISTO_PARA_RECOGER`. El parámetro es obligatorio y otro valor se rechaza con código 400. Se incluyen los pedidos de cualquier fecha.

#### Scenario: Pedidos para cocina
- **WHEN** se consulta `GET /api/pedidos?estado=PAGADO&estado=EN_PREPARACION`
- **THEN** la API responde con código 200 y solo los pedidos en esos dos estados

#### Scenario: Pedido en espera de un día anterior
- **WHEN** existe un pedido en `EN_ESPERA` registrado ayer y se consulta `GET /api/pedidos?estado=EN_ESPERA`
- **THEN** el pedido aparece en la lista con su número y su fecha original

#### Scenario: Ningún pedido en el estado
- **WHEN** no hay pedidos en el estado consultado
- **THEN** la API responde con código 200 y una lista vacía

#### Scenario: Estado ausente o no activo
- **WHEN** se consulta el listado sin estado, con `ENTREGADO`, con `CANCELADO` o con un valor desconocido
- **THEN** la API responde con código 400

### Requirement: Orden de llegada en el listado
El listado SHALL ordenar los pedidos del más antiguo al más reciente, según la hora de pago en los pagados y la hora de registro en los que siguen en espera.

#### Scenario: Pedidos en espera
- **WHEN** se listan dos pedidos en `EN_ESPERA`
- **THEN** aparece primero el que se registró antes

#### Scenario: Pedido antiguo pagado después
- **WHEN** el pedido A se registra antes que el B, pero B se paga antes que A, y se listan los pedidos en `PAGADO`
- **THEN** B aparece antes que A
