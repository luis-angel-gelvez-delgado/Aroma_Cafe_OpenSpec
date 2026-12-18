# Spec Delta

## MODIFIED Requirements

### Requirement: Rutas protegidas por estación
`/caja` SHALL abrirse solo con una sesión de caja y `/cocina` solo con una de cocina. `/historial` SHALL abrirse con la sesión de cualquiera de las dos. Sin el permiso, la aplicación MUST NOT mostrar la pantalla ni consultar sus pedidos. `/estado` SHALL seguir disponible sin sesión.

#### Scenario: Sin sesión
- **WHEN** se abre la dirección raíz, `/caja`, `/cocina` o `/historial` sin una sesión
- **THEN** se muestra el inicio de sesión

#### Scenario: Pantalla de la otra estación
- **WHEN** cocina abre `/caja`
- **THEN** se abre `/cocina`

#### Scenario: Historial con cualquiera de las dos sesiones
- **WHEN** caja o cocina, con su sesión activa, abre o recarga `/historial`
- **THEN** se muestra el historial

#### Scenario: No se puede comprobar la sesión
- **WHEN** se abre `/caja` o `/historial` y el sistema no responde
- **THEN** se muestra el inicio de sesión con el aviso de que no hay conexión con el sistema

#### Scenario: Página de estado sin sesión
- **WHEN** se abre `/estado` sin una sesión
- **THEN** se muestra el estado del sistema

### Requirement: Cierre de sesión desde la pantalla
Las pantallas de caja, cocina e historial SHALL tener un botón "Cerrar sesión" que cierra la sesión y lleva a `/login`. SHALL estar desactivado mientras una acción sobre un pedido está en curso.

#### Scenario: Cierre confirmado por la API
- **WHEN** se pulsa "Cerrar sesión" sin un pedido nuevo a medio armar
- **THEN** se muestra `/login` sin pedir confirmación y, al volver atrás en el navegador, no se abre la pantalla de trabajo

#### Scenario: El cierre falla
- **WHEN** se solicita el cierre y el sistema no responde
- **THEN** la pantalla sigue abierta, conserva lo escrito y avisa que la sesión no se pudo cerrar

#### Scenario: Pago en curso
- **WHEN** se está registrando un pago
- **THEN** no se puede cerrar la sesión hasta que termine

#### Scenario: Cierre desde el historial
- **WHEN** se pulsa "Cerrar sesión" en `/historial`
- **THEN** la sesión se cierra sin pedir confirmación y se muestra `/login`
