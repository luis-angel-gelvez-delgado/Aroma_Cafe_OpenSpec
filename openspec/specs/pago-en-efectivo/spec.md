# pago-en-efectivo Specification

## Purpose

Permite cobrar en efectivo un pedido en espera, calcular el cambio que se entrega al cliente y dejar constancia del pago.

## Requirements

### Requirement: Registro del pago
La API SHALL registrar con `POST /api/pedidos/{id}/pagar` el pago de un pedido en `EN_ESPERA` a partir del valor recibido. El sistema calcula el cambio como valor recibido − total, guarda el valor recibido, el cambio y la hora del pago, y pasa el pedido a `PAGADO`.

#### Scenario: Pago con cambio
- **WHEN** se paga con 20000 un pedido cuyo total es 13000
- **THEN** la API responde con código 200 y el pedido en `PAGADO`, con valor recibido 20000, cambio 7000 y la hora del pago

#### Scenario: Pago exacto
- **WHEN** se paga con 13000 un pedido cuyo total es 13000
- **THEN** el pedido queda en `PAGADO` con cambio 0

### Requirement: Rechazo de un valor insuficiente
El sistema SHALL rechazar con código 422 un pago cuyo valor recibido sea menor que el total. El pedido sigue en `EN_ESPERA` y sin pago.

#### Scenario: Valor insuficiente
- **WHEN** se paga con 12999 un pedido cuyo total es 13000
- **THEN** la API responde con código 422 y el pedido sigue en `EN_ESPERA`, sin pago registrado

#### Scenario: Nuevo intento después del rechazo
- **WHEN** se rechaza un pago por valor insuficiente y se intenta de nuevo con un valor que cubre el total
- **THEN** el pedido queda en `PAGADO`

### Requirement: Validación del valor recibido
El sistema SHALL rechazar con código 400 un pago cuyo valor recibido falte o no sea un entero positivo en pesos.

#### Scenario: Valor ausente o no positivo
- **WHEN** se envía un pago sin valor recibido, con 0 o con un valor negativo
- **THEN** la API responde con código 400 y el pedido no cambia

#### Scenario: Valor con decimales
- **WHEN** se envía un pago con valor recibido 13000.5
- **THEN** la API responde con código 400 y el pedido no cambia

### Requirement: Un solo pago por pedido
El sistema SHALL aceptar como máximo un pago por pedido y rechazar con código 409 el pago de un pedido que no esté en `EN_ESPERA`.

#### Scenario: Pago repetido
- **WHEN** se paga un pedido que ya está en `PAGADO`
- **THEN** la API responde con código 409 y se conservan los datos del primer pago

#### Scenario: Pago de un pedido cancelado
- **WHEN** se paga un pedido en `CANCELADO`
- **THEN** la API responde con código 409 y el pedido sigue en `CANCELADO`, sin pago
