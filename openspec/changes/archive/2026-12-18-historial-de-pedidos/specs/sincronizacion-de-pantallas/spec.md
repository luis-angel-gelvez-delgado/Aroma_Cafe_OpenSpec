# Spec Delta

## MODIFIED Requirements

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
