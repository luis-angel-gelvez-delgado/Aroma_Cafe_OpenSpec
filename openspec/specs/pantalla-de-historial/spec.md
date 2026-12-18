# pantalla-de-historial Specification

## Purpose

Permite a caja y a cocina consultar los pedidos del día y los de fechas anteriores, encontrar uno por fecha, estado o cliente y ver su detalle, sin poder modificarlo.

## Requirements

### Requirement: Acceso y diseño del historial
El frontend SHALL ofrecer el historial en `/historial`, igual para caja y cocina, en PC y en tablet desde 768 píxeles de ancho, con controles de al menos 44 píxeles de alto.

#### Scenario: Historial en una tablet
- **WHEN** se abre `/historial` con 768 píxeles de ancho
- **THEN** los filtros, la lista y el detalle se pueden usar sin desplazamiento horizontal

#### Scenario: Misma pantalla para las dos estaciones
- **WHEN** caja y cocina abren `/historial`
- **THEN** ambas ven los mismos pedidos, filtros y datos

### Requirement: Solo lectura
El historial MUST NOT ofrecer ninguna acción que registre o cambie un pedido, sea cual sea su estado o la estación.

#### Scenario: Pedido en espera visto por caja
- **WHEN** caja ve en el historial un pedido en `EN_ESPERA` y abre su detalle
- **THEN** no hay botones para cobrarlo, editarlo ni cancelarlo

### Requirement: Ida al historial y regreso
Las pantallas de caja y cocina SHALL tener un botón "Historial" que abre `/historial`, desactivado mientras una acción sobre un pedido está en curso. El historial SHALL tener un botón "Volver a pedidos" que lleva a la pantalla de trabajo de la estación.

#### Scenario: Ida y regreso de cocina
- **WHEN** cocina pulsa "Historial" y después "Volver a pedidos"
- **THEN** se abre `/historial` y después `/cocina`, sin iniciar sesión de nuevo

#### Scenario: Regreso de caja
- **WHEN** caja pulsa "Volver a pedidos" en el historial
- **THEN** se abre `/caja`

#### Scenario: Pago en curso
- **WHEN** se está registrando un pago
- **THEN** no se puede ir al historial hasta que termine

### Requirement: Confirmación al ir al historial con un pedido a medio armar
"Historial" SHALL pedir confirmación, con el aviso de que el pedido se perderá, en los mismos casos en que la pide "Cerrar sesión". En cualquier otro caso MUST NOT pedirla.

#### Scenario: Ida confirmada
- **WHEN** el pedido nuevo tiene una línea, se pulsa "Historial" y se confirma
- **THEN** se abre `/historial` y la sesión sigue activa

#### Scenario: Ida no confirmada
- **WHEN** el pedido nuevo tiene una línea, se pulsa "Historial" y no se confirma
- **THEN** la pantalla de caja sigue abierta y el pedido conserva todo lo escrito y el paso en que estaba

#### Scenario: Sin pedido a medio armar
- **WHEN** se pulsa "Historial" con el formulario vacío
- **THEN** se abre `/historial` sin pedir confirmación

### Requirement: Pedidos del día al abrir
Al abrirse, el historial SHALL consultar los pedidos de hoy en Colombia, de todos los estados y clientes, sin depender de la zona horaria del dispositivo.

#### Scenario: Abrir el historial
- **WHEN** se abre `/historial` el 17/12/2026
- **THEN** los campos "Desde" y "Hasta" tienen esa fecha y se muestran los pedidos de ese día

#### Scenario: Dispositivo con otra zona horaria
- **WHEN** en Colombia es 17/12/2026 a las 22:00 y el dispositivo está en una zona donde ya es 18/12/2026
- **THEN** se consultan los pedidos del 17/12/2026

### Requirement: Filtros de la pantalla
La pantalla SHALL permitir filtrar por "Desde", "Hasta", estado ("Todos" o uno de los seis) y nombre del cliente. Los filtros SHALL aplicarse con "Buscar" o con Enter, y mostrar la primera página. "Pedidos de hoy" SHALL quitar los filtros y consultar el día actual.

#### Scenario: Buscar con filtros
- **WHEN** se elige un rango, el estado "Entregado" y el cliente "marta", y se pulsa "Buscar"
- **THEN** se muestran solo los pedidos que cumplen los tres filtros, desde la primera página

#### Scenario: Filtro cambiado sin buscar
- **WHEN** se cambia un filtro sin pulsar "Buscar" y se pasa a la página siguiente
- **THEN** se muestra la página siguiente de la última búsqueda

#### Scenario: Volver a los pedidos del día
- **WHEN** se pulsa "Pedidos de hoy" después de una búsqueda
- **THEN** los filtros vuelven a su valor inicial y se muestran los pedidos de hoy

#### Scenario: Fecha ausente
- **WHEN** se pulsa "Buscar" sin una de las dos fechas
- **THEN** no se envía la consulta y se indica qué falta

#### Scenario: Rango al revés
- **WHEN** "Desde" es posterior a "Hasta" y se pulsa "Buscar"
- **THEN** no se envía la consulta y se indica que la fecha inicial no puede ser posterior a la final

### Requirement: Lista de pedidos del historial
Cada pedido de la lista SHALL mostrar su número, fecha y hora de registro en Colombia, cliente, estado y total, y un botón "Ver detalle". La pantalla SHALL indicar cuántos pedidos cumplen los filtros. El estado SHALL leerse como texto, no solo como color.

#### Scenario: Pedido entregado
- **WHEN** la lista incluye el pedido 7 de Marta, registrado el 17/12/2026 a las 10:05 a. m., entregado y con total 13000
- **THEN** se ven el número 7, la fecha 17/12/2026, la hora 10:05 a. m., "Marta", "Entregado" y $13.000

#### Scenario: Sin resultados
- **WHEN** ningún pedido cumple los filtros
- **THEN** la pantalla lo indica con un mensaje, sin botones de página

### Requirement: Cambio de página
Si hay más de una página, la pantalla SHALL indicar la actual y el total, y ofrecer "Anterior" y "Siguiente", cada uno desactivado cuando no hay más páginas en ese sentido.

#### Scenario: Avanzar
- **WHEN** hay 45 pedidos y se pulsa "Siguiente" en la primera página
- **THEN** se ven los 20 pedidos siguientes y "Página 2 de 3"

#### Scenario: Primera y última página
- **WHEN** se está en la primera o en la última página
- **THEN** "Anterior" o "Siguiente", respectivamente, está desactivado

#### Scenario: La página dejó de existir
- **WHEN** se pide la página 3 y, porque varios pedidos cambiaron de estado, ya solo hay 2
- **THEN** se muestra la página 2

### Requirement: Espera y fallos de la consulta
La pantalla SHALL indicar cuándo está consultando y, si la consulta falla, avisarlo en español, anunciarlo a los lectores de pantalla y ofrecer "Reintentar". MUST NOT mostrar los pedidos de una búsqueda anterior como si fueran el resultado de la actual.

#### Scenario: Consulta en curso
- **WHEN** todavía no hay respuesta
- **THEN** se indica que los pedidos se están cargando, en lugar de decir que no hay pedidos

#### Scenario: El sistema no responde
- **WHEN** una consulta falla o pasa 10 segundos sin respuesta
- **THEN** se avisa que no se pudieron consultar los pedidos, los filtros conservan lo escrito y "Reintentar" repite la misma consulta

#### Scenario: Respuestas en desorden
- **WHEN** se hacen dos búsquedas seguidas y la respuesta de la primera llega después de la de la segunda
- **THEN** se muestran los resultados de la segunda

#### Scenario: La sesión terminó
- **WHEN** la API responde 401 a una consulta
- **THEN** se muestra `/login` con el aviso de que la sesión terminó

### Requirement: Sin actualización automática
El historial SHALL consultar pedidos solo al abrirse o cuando el usuario lo pide. MUST NOT cambiar la lista ni un detalle abierto por su cuenta.

#### Scenario: Pantalla abierta
- **WHEN** el historial queda abierto un minuto sin usarse
- **THEN** no se envían más consultas

#### Scenario: Ver un cambio reciente
- **WHEN** un pedido de la lista se entrega en la otra estación y se pulsa "Buscar"
- **THEN** el pedido aparece como "Entregado"

### Requirement: Detalle del pedido
"Ver detalle" SHALL abrir una ventana pequeña sobre el historial con el número, estado, fecha y hora de registro en Colombia, cliente, modalidad, líneas y total. Cada línea SHALL mostrar producto, tamaño, adicionales, cantidad, precio unitario y subtotal.

#### Scenario: Pedido con varias líneas
- **WHEN** se abre el detalle de un pedido para llevar con 2 Latte grandes con shot extra a $12.000 y 1 Croissant a $5.000
- **THEN** se ven "Para llevar", el Latte con "Grande", "Shot extra", cantidad 2, $12.000 y $24.000, el Croissant sin tamaño ni adicionales, y un total de $29.000

### Requirement: Pago en el detalle
El detalle SHALL mostrar el valor recibido y el cambio de un pedido pagado, o "Sin pago registrado" si no tiene pago.

#### Scenario: Pedido pagado
- **WHEN** se abre el detalle de un pedido de 13000 pagado con 20000
- **THEN** se ven el valor recibido $20.000 y el cambio $7.000

#### Scenario: Pago exacto
- **WHEN** se abre el detalle de un pedido pagado con el valor exacto
- **THEN** se ve un cambio de $0

#### Scenario: Pedido sin pago
- **WHEN** se abre el detalle de un pedido cancelado o en espera
- **THEN** se ve "Sin pago registrado", sin valor recibido ni cambio

### Requirement: Uso de la ventana de detalle
La ventana SHALL cerrarse con su botón "Cerrar" o con la tecla Escape. Mientras está abierta, el resto de la pantalla MUST NOT poder usarse, y al cerrarse el foco SHALL volver al botón que la abrió.

#### Scenario: Cerrar el detalle
- **WHEN** se cierra el detalle de un pedido de la página 2
- **THEN** siguen a la vista la página 2 y los mismos filtros, y el foco queda en el "Ver detalle" de ese pedido

#### Scenario: Pedido con muchas líneas
- **WHEN** el contenido no cabe en el alto de la pantalla
- **THEN** se puede recorrer dentro de la ventana y el botón "Cerrar" sigue siendo accesible
