# pantalla-de-cocina Specification

## Purpose

Muestra a la estación de cocina qué debe preparar y en qué orden, y le permite indicar con un toque que empezó o terminó cada pedido.

## Requirements

### Requirement: Acceso y diseño de la pantalla de cocina
El frontend SHALL ofrecer la pantalla de cocina en `/cocina`, diseñada para usarse con el dedo en una tablet, en posición vertical u horizontal.

#### Scenario: Pantalla de cocina en una tablet
- **WHEN** se abre `/cocina` con 768 o con 1024 píxeles de ancho
- **THEN** la cola se puede leer y usar sin desplazamiento horizontal

#### Scenario: Tamaño de los botones
- **WHEN** se muestra un pedido en la cola
- **THEN** su botón de acción ocupa el ancho de la tarjeta y mide al menos 64 píxeles de alto

### Requirement: Cola por orden de pago
La pantalla SHALL mostrar en una sola cola los pedidos en `PAGADO` y en `EN_PREPARACION`, del que se pagó primero al último. Cada pedido SHALL mantener su lugar al empezar a prepararse.

#### Scenario: Orden de la cola
- **WHEN** el pedido A se registró antes que el B, pero B se pagó antes que A
- **THEN** B aparece antes que A

#### Scenario: Pedido recién pagado
- **WHEN** caja registra el pago de un pedido
- **THEN** el pedido aparece al final de la cola en la siguiente actualización

#### Scenario: Pedidos en otros estados
- **WHEN** hay pedidos en espera, listos, entregados o cancelados
- **THEN** no aparecen en la cola

#### Scenario: Cola vacía
- **WHEN** no hay pedidos pagados ni en preparación
- **THEN** la pantalla lo indica con un mensaje

### Requirement: Contenido de cada pedido en cocina
Cada pedido de la cola SHALL mostrar su número, cliente, modalidad, estado ("Pagado" o "En preparación") y todas sus líneas con cantidad, producto, tamaño y adicionales. Los dos estados SHALL distinguirse también por el texto, no solo por el color.

#### Scenario: Pedido con varias líneas
- **WHEN** la cola incluye un pedido con 2 Latte grandes con shot extra y 1 Croissant
- **THEN** se ven las dos líneas, la primera con su tamaño y su adicional, y la segunda sin tamaño

### Requirement: Avance del pedido desde cocina
Cada pedido SHALL ofrecer solo la acción que corresponde a su estado: "Empezar" en `PAGADO` y "Listo" en `EN_PREPARACION`. La acción se aplica con un solo toque, sin confirmación.

#### Scenario: Empezar un pedido
- **WHEN** se toca "Empezar" en un pedido pagado
- **THEN** el pedido pasa a `EN_PREPARACION`, conserva su lugar y ofrece "Listo"

#### Scenario: Terminar un pedido
- **WHEN** se toca "Listo" en un pedido en preparación
- **THEN** el pedido pasa a `LISTO_PARA_RECOGER` y desaparece de la cola

#### Scenario: Varios pedidos en preparación
- **WHEN** hay un pedido en preparación y se toca "Empezar" en otro
- **THEN** ambos quedan en preparación
