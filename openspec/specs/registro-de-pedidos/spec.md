# registro-de-pedidos Specification

## Purpose

Permite registrar los pedidos de mostrador, identificarlos con un número corto para llamar al cliente, corregirlos mientras no se hayan pagado y consultarlos.

## Requirements

### Requirement: Registro de un pedido
La API SHALL registrar un pedido con `POST /api/pedidos`, a partir del nombre del cliente, la modalidad (`PARA_LLEVAR` o `CONSUMO_EN_LOCAL`) y una o más líneas con producto, tamaño, adicionales y cantidad. El pedido queda en `EN_ESPERA`.

#### Scenario: Pedido válido
- **WHEN** se registra un pedido con cliente, modalidad y al menos una línea válida
- **THEN** la API responde con código 201, la dirección del pedido en la cabecera `Location` y el pedido completo en estado `EN_ESPERA` y sin pago

#### Scenario: Mismo producto con opciones distintas
- **WHEN** se registra un pedido con un Latte `PEQUENO` y un Latte `GRANDE`
- **THEN** el pedido conserva dos líneas, en el orden en que se enviaron

#### Scenario: Pedidos en espera anteriores
- **WHEN** existen pedidos en `EN_ESPERA` y se registra otro
- **THEN** el pedido nuevo se registra con normalidad

### Requirement: Validación de los datos del pedido
El sistema SHALL rechazar con código 400, sin guardar nada, un pedido sin modalidad, sin líneas, con un nombre de cliente vacío o de más de 100 caracteres, o con una cantidad que no sea un entero de 1 a 99. Los espacios al inicio y al final del nombre se descartan.

#### Scenario: Sin nombre del cliente
- **WHEN** se envía un pedido cuyo nombre de cliente falta o solo tiene espacios
- **THEN** la API responde con código 400 y el pedido no se registra

#### Scenario: Sin modalidad
- **WHEN** se envía un pedido sin modalidad
- **THEN** la API responde con código 400 y el pedido no se registra

#### Scenario: Sin líneas
- **WHEN** se envía un pedido con la lista de líneas vacía
- **THEN** la API responde con código 400 y el pedido no se registra

#### Scenario: Cantidad fuera de rango
- **WHEN** se envía una línea con cantidad 0, 100 o 1.5
- **THEN** la API responde con código 400 y el pedido no se registra

#### Scenario: Una línea válida y otra inválida
- **WHEN** se envía un pedido con una línea válida y otra inválida
- **THEN** la API responde con código 400 y no se guarda ninguna de las dos

### Requirement: Número del día
Cada pedido SHALL recibir al registrarse un número consecutivo que empieza en 1 cada día, según la fecha de Colombia, y es independiente de su identificador técnico. El pedido conserva siempre su número y su fecha, y dos pedidos de la misma fecha MUST NOT compartir número.

#### Scenario: Primer pedido del día
- **WHEN** se registra el primer pedido de una fecha
- **THEN** el pedido recibe el número 1 y esa fecha

#### Scenario: Cambio de día en Colombia
- **WHEN** se registra un pedido a las 23:59 y otro a las 00:00 siguientes, hora de Colombia
- **THEN** el segundo recibe el número 1 y la fecha del nuevo día

#### Scenario: Registros simultáneos
- **WHEN** se registran varios pedidos al mismo tiempo
- **THEN** todos se registran, con números distintos y consecutivos

#### Scenario: Pedido rechazado
- **WHEN** se rechaza un pedido por datos inválidos y después se registra uno válido
- **THEN** el pedido válido recibe el número siguiente al último registrado, sin saltos

### Requirement: Edición de un pedido en espera
La API SHALL permitir con `PUT /api/pedidos/{id}` reemplazar el cliente, la modalidad y todas las líneas de un pedido en `EN_ESPERA`, con las mismas validaciones del registro. Los precios se calculan de nuevo con el catálogo vigente. El identificador, el número, la fecha y la hora de registro no cambian.

#### Scenario: Edición válida
- **WHEN** se edita un pedido en `EN_ESPERA` con otras líneas
- **THEN** la API responde con código 200 y el pedido con las líneas nuevas, el total recalculado y el mismo número

#### Scenario: Edición con datos inválidos
- **WHEN** se edita un pedido en `EN_ESPERA` con una línea inválida
- **THEN** la API responde con código 400 y el pedido conserva sus datos anteriores

#### Scenario: Edición de un pedido pagado
- **WHEN** se edita un pedido que no está en `EN_ESPERA`
- **THEN** la API responde con código 409 y el pedido no cambia

#### Scenario: Edición de un pedido con precios anteriores
- **WHEN** se edita un pedido en `EN_ESPERA` guardado con un precio distinto del vigente
- **THEN** todas sus líneas quedan con los precios vigentes

### Requirement: Consulta de un pedido
La API SHALL devolver con `GET /api/pedidos/{id}` un pedido en cualquier estado, con su identificador, número, fecha, hora de registro, estado, versión, cliente, modalidad, líneas con sus precios, total y datos del pago si existe.

#### Scenario: Pedido pagado
- **WHEN** se consulta un pedido pagado
- **THEN** la API responde con código 200 e incluye el valor recibido, el cambio y la hora del pago

#### Scenario: Pedido sin pago
- **WHEN** se consulta un pedido en `EN_ESPERA` o `CANCELADO`
- **THEN** la API responde con código 200 e indica que no tiene pago

#### Scenario: Pedido inexistente
- **WHEN** se consulta un identificador que no existe
- **THEN** la API responde con código 404
