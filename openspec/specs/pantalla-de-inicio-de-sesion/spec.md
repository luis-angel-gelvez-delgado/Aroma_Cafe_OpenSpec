# pantalla-de-inicio-de-sesion Specification

## Purpose

Permite que cada estación inicie y cierre su sesión, la lleva directo a su pantalla de trabajo y le explica qué pasó cuando la sesión termina.

## Requirements

### Requirement: Formulario de inicio de sesión
El frontend SHALL ofrecer en `/login` la elección de la estación, "Caja" o "Cocina", y un campo para la contraseña que no muestra lo escrito. Ninguna estación viene preseleccionada. SHALL poder usarse en PC y en tablet desde 768 píxeles de ancho, con controles de al menos 44 píxeles de alto.

#### Scenario: Faltan datos
- **WHEN** se intenta entrar sin elegir la estación o sin escribir la contraseña
- **THEN** no se envía la solicitud y se indica qué falta

#### Scenario: Envío con el teclado
- **WHEN** se elige la estación, se escribe la contraseña y se pulsa Enter
- **THEN** se envía el inicio de sesión

#### Scenario: Doble clic
- **WHEN** se hace doble clic en "Entrar"
- **THEN** se envía una sola solicitud

### Requirement: Inicio de sesión rechazado o sin respuesta
Si el inicio de sesión no se completa, la pantalla SHALL seguir en `/login`, indicar la causa en español, anunciarla a los lectores de pantalla y permitir otro intento.

#### Scenario: Contraseña incorrecta
- **WHEN** la API rechaza las credenciales
- **THEN** se muestra el mensaje de la API, se conserva la estación elegida y se vacía la contraseña

#### Scenario: El sistema no responde
- **WHEN** el inicio de sesión falla por la red o pasa 10 segundos sin respuesta
- **THEN** se avisa que no hay conexión con el sistema y el botón se activa de nuevo

### Requirement: Pantalla de cada estación
Después de iniciar sesión, la aplicación SHALL llevar a caja a `/caja` y a cocina a `/cocina`. Con una sesión activa, la dirección raíz y `/login` SHALL llevar a esa misma pantalla.

#### Scenario: Entra caja
- **WHEN** caja inicia sesión
- **THEN** se abre `/caja`

#### Scenario: Entra cocina
- **WHEN** cocina inicia sesión
- **THEN** se abre `/cocina`

#### Scenario: Recargar la página
- **WHEN** una estación con sesión activa recarga su pantalla
- **THEN** sigue en ella, sin iniciar sesión de nuevo

#### Scenario: Abrir el inicio con una sesión activa
- **WHEN** cocina, con una sesión activa, abre la dirección raíz o `/login`
- **THEN** se abre `/cocina`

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

### Requirement: Confirmación al cerrar con un pedido a medio armar
"Cerrar sesión" SHALL pedir confirmación, con el aviso de que el pedido se perderá, solo si en caja hay un pedido nuevo a medio armar: con alguna línea agregada, una línea con el producto ya elegido, el nombre del cliente o la modalidad. En cualquier otro caso MUST NOT pedirla.

#### Scenario: Cierre confirmado
- **WHEN** el pedido nuevo tiene una línea, se pulsa "Cerrar sesión" y se confirma
- **THEN** la sesión se cierra y se muestra `/login`

#### Scenario: Cierre no confirmado
- **WHEN** el pedido nuevo tiene una línea, se pulsa "Cerrar sesión" y no se confirma
- **THEN** no se envía la solicitud y el pedido conserva todo lo escrito y el paso en que estaba

#### Scenario: Línea sin agregar
- **WHEN** se eligió un Latte, todavía no se agregó al pedido y se pulsa "Cerrar sesión"
- **THEN** se pide confirmación

#### Scenario: Pedido a medio armar detrás de un cobro
- **WHEN** hay un pedido nuevo a medio armar, se abre el cobro de otro y se pulsa "Cerrar sesión"
- **THEN** se pide confirmación

#### Scenario: Pedido vacío o recién registrado
- **WHEN** se pulsa "Cerrar sesión" con el formulario vacío, porque no se ha escrito nada, se quitó todo o se acaba de registrar el pedido
- **THEN** la sesión se cierra sin pedir confirmación

#### Scenario: Edición sin guardar
- **WHEN** solo hay una edición abierta, sin un pedido nuevo a medio armar, y se pulsa "Cerrar sesión"
- **THEN** la sesión se cierra sin pedir confirmación y el pedido editado conserva sus datos anteriores

#### Scenario: Cocina
- **WHEN** se pulsa "Cerrar sesión" en `/cocina`
- **THEN** la sesión se cierra sin pedir confirmación

### Requirement: Regreso al inicio cuando la sesión termina
Si la API responde 401 a una consulta o a una acción, la aplicación SHALL llevar a `/login` e indicar que la sesión terminó porque venció o porque se inició en otro equipo. MUST NOT repetir la acción rechazada.

#### Scenario: Sesión iniciada en otro equipo
- **WHEN** la pantalla de caja está abierta y caja inicia sesión en otro equipo
- **THEN** en la siguiente actualización, la primera pantalla pasa a `/login` con el aviso

#### Scenario: Acción con la sesión vencida
- **WHEN** se pulsa "Empezar" con la sesión vencida
- **THEN** se muestra `/login` con el aviso y el pedido no cambia

#### Scenario: Contraseña incorrecta
- **WHEN** la API responde 401 al inicio de sesión
- **THEN** se muestra el mensaje de credenciales, no el de sesión terminada

#### Scenario: El aviso desaparece
- **WHEN** se inicia sesión después de ver el aviso y más tarde se cierra
- **THEN** `/login` ya no lo muestra
