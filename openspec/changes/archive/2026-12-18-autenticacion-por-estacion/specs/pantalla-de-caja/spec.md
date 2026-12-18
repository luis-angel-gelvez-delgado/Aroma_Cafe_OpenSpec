## MODIFIED Requirements

### Requirement: Acceso y diseño de la pantalla de caja
El frontend SHALL ofrecer la pantalla de caja en `/caja`, diseñada para PC y utilizable en tablet desde 768 píxeles de ancho. La dirección raíz SHALL llevar a esta pantalla cuando la sesión es de caja.

#### Scenario: Pantalla de caja en un PC
- **WHEN** se abre `/caja` con 1366 píxeles de ancho
- **THEN** se ven lado a lado el nuevo pedido y las listas de pedidos en espera y listos para entregar

#### Scenario: Pantalla de caja en una tablet
- **WHEN** se abre `/caja` con 768 píxeles de ancho
- **THEN** todas las secciones se pueden usar sin desplazamiento horizontal

#### Scenario: Dirección raíz
- **WHEN** se abre la dirección raíz de la aplicación con una sesión de caja
- **THEN** se muestra la pantalla de caja
