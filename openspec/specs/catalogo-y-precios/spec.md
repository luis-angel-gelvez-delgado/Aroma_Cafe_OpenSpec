# catalogo-y-precios Specification

## Purpose

Define qué vende Café Aroma, qué tamaños y adicionales admite cada producto y cómo se calcula el precio de cada línea de un pedido.

## Requirements

### Requirement: Consulta del catálogo
La API SHALL exponer `GET /api/catalogo`, que devuelve los 10 productos con su identificador, nombre, categoría y precio base, junto con los tamaños y adicionales que admite cada uno y el recargo de cada opción. Los precios son enteros en pesos colombianos.

#### Scenario: Catálogo completo
- **WHEN** se consulta `GET /api/catalogo`
- **THEN** la API responde con código 200 y estos productos, en este orden:

| ID | Producto | Categoría | Precio base |
|---|---|---|---|
| 1 | Espresso | `BEBIDA_CALIENTE` | 4000 |
| 2 | Americano | `BEBIDA_CALIENTE` | 4500 |
| 3 | Capuchino | `BEBIDA_CALIENTE` | 6500 |
| 4 | Latte | `BEBIDA_CALIENTE` | 7000 |
| 5 | Chocolate Caliente | `BEBIDA_CALIENTE` | 6000 |
| 6 | Frappé de Café | `BEBIDA_FRIA` | 10000 |
| 7 | Té Helado | `BEBIDA_FRIA` | 7000 |
| 8 | Croissant | `PANADERIA` | 5000 |
| 9 | Muffin de Arándanos | `PANADERIA` | 5500 |
| 10 | Sándwich de Jamón y Queso | `PANADERIA` | 9500 |

#### Scenario: Opciones de una bebida caliente
- **WHEN** se consulta el catálogo
- **THEN** cada bebida caliente ofrece los tamaños `PEQUENO` (+0), `MEDIANO` (+1500) y `GRANDE` (+3000), y los adicionales `DESLACTOSADA` (+1000), `SHOT_EXTRA` (+2000) y `SIN_AZUCAR` (+0)

#### Scenario: Opciones de una bebida fría
- **WHEN** se consulta el catálogo
- **THEN** cada bebida fría ofrece los tamaños `MEDIANO` (+0) y `GRANDE` (+1500), y los adicionales `DESLACTOSADA` (+1000) y `SHOT_EXTRA` (+2000)

#### Scenario: Opciones de panadería
- **WHEN** se consulta el catálogo
- **THEN** los productos de panadería no ofrecen tamaños ni adicionales

### Requirement: Validación del producto y el tamaño
El sistema SHALL rechazar con código 400 una línea cuyo producto no exista en el catálogo o cuyo tamaño no corresponda a la categoría del producto. El tamaño es obligatorio en las bebidas y MUST NOT indicarse en panadería.

#### Scenario: Producto inexistente
- **WHEN** se envía una línea con el producto 99
- **THEN** la API responde con código 400

#### Scenario: Bebida sin tamaño
- **WHEN** se envía un Latte sin tamaño
- **THEN** la API responde con código 400

#### Scenario: Bebida fría pequeña
- **WHEN** se envía un Té Helado de tamaño `PEQUENO`
- **THEN** la API responde con código 400

#### Scenario: Panadería con tamaño
- **WHEN** se envía un Croissant de tamaño `GRANDE`
- **THEN** la API responde con código 400

### Requirement: Validación de los adicionales
El sistema SHALL rechazar con código 400 una línea con un adicional que no corresponda a la categoría del producto o que esté repetido. Una línea puede no llevar adicionales.

#### Scenario: Bebida fría sin azúcar
- **WHEN** se envía un Frappé de Café con el adicional `SIN_AZUCAR`
- **THEN** la API responde con código 400

#### Scenario: Panadería con adicional
- **WHEN** se envía un Muffin de Arándanos con el adicional `DESLACTOSADA`
- **THEN** la API responde con código 400

#### Scenario: Adicional repetido
- **WHEN** se envía un Latte con el adicional `SHOT_EXTRA` dos veces
- **THEN** la API responde con código 400

### Requirement: Cálculo del precio
El sistema SHALL calcular el precio unitario de cada línea como precio base + recargo del tamaño + recargos de los adicionales, el subtotal como precio unitario × cantidad, y el total del pedido como la suma de los subtotales. Los precios que envíe el cliente de la API MUST NOT tenerse en cuenta.

#### Scenario: Latte con adicionales
- **WHEN** se registra un Latte `GRANDE` con `SHOT_EXTRA` y `DESLACTOSADA`, cantidad 1
- **THEN** el precio unitario es 13000

#### Scenario: Frappé grande
- **WHEN** se registra un Frappé de Café `GRANDE` sin adicionales, cantidad 1
- **THEN** el precio unitario es 11500

#### Scenario: Pedido con varias líneas
- **WHEN** se registra un pedido con 2 Capuchinos `MEDIANO` con `SIN_AZUCAR` y 3 Croissants
- **THEN** los subtotales son 16000 y 15000, y el total es 31000

#### Scenario: Solicitud con precios
- **WHEN** se registra un Espresso `PEQUENO` y la solicitud incluye un precio de 1
- **THEN** el precio unitario es 4000

### Requirement: Precios conservados en el pedido
Cada línea SHALL conservar el nombre del producto, el tamaño, los adicionales y el precio con que se registró. Un cambio posterior del catálogo MUST NOT modificar los pedidos existentes.

#### Scenario: El catálogo cambia después del registro
- **WHEN** se consulta un pedido guardado con un nombre y un precio de producto distintos de los del catálogo vigente
- **THEN** el pedido muestra el nombre, los precios y el total con que se guardó

#### Scenario: Cobro de un pedido anterior al cambio de precios
- **WHEN** se paga un pedido en espera guardado con un precio distinto del vigente
- **THEN** el total que se cobra es el guardado en el pedido
