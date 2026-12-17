# Spec Delta

## Purpose

Permite a la estación de caja registrar los pedidos de mostrador, corregirlos o cancelarlos mientras esperan, cobrarlos en efectivo y entregarlos cuando cocina los termina.

## ADDED Requirements

### Requirement: Acceso y diseño de la pantalla de caja
El frontend SHALL ofrecer la pantalla de caja en `/caja`, diseñada para PC y utilizable en tablet desde 768 píxeles de ancho. La dirección raíz SHALL llevar a esta pantalla.

#### Scenario: Pantalla de caja en un PC
- **WHEN** se abre `/caja` con 1366 píxeles de ancho
- **THEN** se ven lado a lado el nuevo pedido y las listas de pedidos en espera y listos para entregar

#### Scenario: Pantalla de caja en una tablet
- **WHEN** se abre `/caja` con 768 píxeles de ancho
- **THEN** todas las secciones se pueden usar sin desplazamiento horizontal

#### Scenario: Dirección raíz
- **WHEN** se abre la dirección raíz de la aplicación
- **THEN** se muestra la pantalla de caja

### Requirement: Catálogo en el formulario
El formulario SHALL mostrar los productos del catálogo agrupados por categoría, con su precio base. Al elegir un producto SHALL ofrecer solo los tamaños y adicionales que el catálogo admite para él, con el recargo de cada uno.

#### Scenario: Bebida caliente
- **WHEN** se elige un Latte
- **THEN** se ofrecen los tamaños pequeño, mediano y grande, y los adicionales deslactosada, shot extra y sin azúcar

#### Scenario: Bebida fría
- **WHEN** se elige un Té Helado
- **THEN** se ofrecen los tamaños mediano y grande, y los adicionales deslactosada y shot extra

#### Scenario: Panadería
- **WHEN** se elige un Croissant
- **THEN** no se ofrecen tamaños ni adicionales

#### Scenario: El catálogo no se puede cargar
- **WHEN** falla la consulta del catálogo al abrir la pantalla
- **THEN** se avisa del fallo con un botón para reintentar, y las listas de pedidos siguen funcionando

### Requirement: Líneas del pedido
El formulario SHALL permitir agregar una o más líneas con producto, tamaño, adicionales y una cantidad de 1 a 99, cambiar la cantidad de una línea y quitarla. El tamaño no viene preseleccionado, y una bebida sin tamaño MUST NOT poder agregarse.

#### Scenario: Agregar una bebida
- **WHEN** se elige un Latte grande con shot extra, cantidad 2, y se agrega
- **THEN** el pedido muestra una línea con esos datos y el formulario queda listo para elegir otro producto

#### Scenario: Bebida sin tamaño
- **WHEN** se elige un Latte y no se indica el tamaño
- **THEN** no se puede agregar la línea

#### Scenario: Mismo producto con opciones distintas
- **WHEN** se agrega un Latte pequeño y después un Latte grande
- **THEN** el pedido muestra dos líneas, en ese orden

#### Scenario: Límites de la cantidad
- **WHEN** la cantidad de una línea es 1 o 99
- **THEN** no se puede bajar de 1 ni subir de 99

#### Scenario: Quitar una línea
- **WHEN** se quita una línea del pedido
- **THEN** las demás líneas se conservan en el mismo orden

### Requirement: Registro desde la pantalla
Caja SHALL poder registrar el pedido con el nombre del cliente, la modalidad ("Para llevar" o "Consumir en el local") y sus líneas. La modalidad no viene preseleccionada. Al registrarlo, la pantalla SHALL vaciar el formulario y abrir el cobro de ese pedido, con su número y el total calculado por la API.

#### Scenario: Pedido registrado
- **WHEN** se registra un pedido válido
- **THEN** el formulario queda vacío, el pedido aparece en la lista de espera y se abre su cobro con el número y el total

#### Scenario: Faltan datos
- **WHEN** se intenta registrar sin nombre del cliente, con un nombre de solo espacios, sin modalidad o sin líneas
- **THEN** no se envía la solicitud y se indica qué falta

#### Scenario: Nombre demasiado largo
- **WHEN** se intenta registrar con un nombre de más de 100 caracteres
- **THEN** no se envía la solicitud y se indica el límite

#### Scenario: La API rechaza los datos
- **WHEN** la API responde 400 al registro
- **THEN** se muestra el mensaje de la API y el formulario conserva todo lo escrito

#### Scenario: Registro sin respuesta
- **WHEN** se envía el registro y se pierde la conexión antes de recibir respuesta
- **THEN** el formulario conserva lo escrito, la lista de espera se actualiza y se avisa que hay que revisarla antes de intentarlo de nuevo, porque el pedido pudo quedar registrado

### Requirement: Lista de pedidos en espera
La pantalla SHALL mostrar todos los pedidos en `EN_ESPERA`, del más antiguo al más reciente, con número, cliente, modalidad, líneas y total, y con las acciones "Cobrar", "Editar" y "Cancelar". Mientras una edición o un cobro estén abiertos, estas acciones SHALL estar desactivadas.

#### Scenario: Pedidos en espera
- **WHEN** hay dos pedidos en espera
- **THEN** se muestran ambos, primero el que se registró antes

#### Scenario: Sin pedidos en espera
- **WHEN** no hay pedidos en espera
- **THEN** la sección lo indica con un mensaje

#### Scenario: Edición abierta
- **WHEN** se está editando un pedido
- **THEN** no se puede cobrar, editar ni cancelar otro desde la lista hasta guardar la edición o salir de ella

### Requirement: Edición desde la pantalla
Caja SHALL poder editar el cliente, la modalidad y las líneas de un pedido en espera, con las mismas reglas del registro. Abrir una edición MUST NOT borrar un pedido nuevo a medio escribir, y las actualizaciones automáticas MUST NOT modificar lo que se está editando.

#### Scenario: Edición guardada
- **WHEN** se edita un pedido en espera y se guarda
- **THEN** la edición se cierra y la lista muestra el pedido con los datos nuevos, el mismo número y el total recalculado por la API

#### Scenario: Salir sin guardar
- **WHEN** se sale de la edición sin guardar
- **THEN** el pedido conserva sus datos anteriores

#### Scenario: Pedido nuevo a medio escribir
- **WHEN** hay un pedido nuevo a medio escribir, se abre la edición de otro y se cierra
- **THEN** el pedido nuevo conserva todo lo escrito

#### Scenario: Conflicto al guardar un pedido que sigue en espera
- **WHEN** la API responde 409 al guardar y el pedido recargado sigue en `EN_ESPERA`
- **THEN** la edición muestra los datos actuales del pedido y se avisa que cambió y que hay que repetir la edición

#### Scenario: Conflicto al guardar un pedido que ya no está en espera
- **WHEN** la API responde 409 al guardar y el pedido recargado ya no está en `EN_ESPERA`
- **THEN** la edición se cierra y se avisa el estado actual del pedido

### Requirement: Cancelación desde la pantalla
Caja SHALL poder cancelar un pedido en espera, después de confirmarlo.

#### Scenario: Cancelación confirmada
- **WHEN** se elige "Cancelar" en un pedido en espera y se confirma
- **THEN** el pedido se cancela y desaparece de la lista

#### Scenario: Cancelación no confirmada
- **WHEN** se elige "Cancelar" y no se confirma
- **THEN** no se envía la solicitud y el pedido sigue en la lista

### Requirement: Cobro desde la pantalla
El cobro SHALL mostrar el número, el cliente, las líneas y el total del pedido, y pedir el valor recibido en pesos enteros. Admite puntos como separador de miles. Al registrarse el pago, SHALL mostrar el cambio calculado por la API hasta que caja lo cierre.

#### Scenario: Pago con cambio
- **WHEN** se cobra con 20000 un pedido cuyo total es 13000
- **THEN** se muestra el cambio de $7.000 y el pedido sale de la lista de espera

#### Scenario: Pago exacto
- **WHEN** se cobra con 13000 un pedido cuyo total es 13000
- **THEN** se muestra un cambio de $0

#### Scenario: El cambio sigue visible
- **WHEN** se muestra el cambio y la pantalla se actualiza sola
- **THEN** el cambio sigue visible hasta que caja lo cierra

#### Scenario: Valor con separador de miles
- **WHEN** se escribe `20.000` como valor recibido
- **THEN** se envía un valor recibido de 20000

#### Scenario: Valor que no es un entero positivo
- **WHEN** el valor recibido está vacío, es 0, es negativo o tiene decimales o letras
- **THEN** no se envía la solicitud y se indica que el valor no es válido

#### Scenario: Valor insuficiente
- **WHEN** la API responde 422 porque el valor recibido no cubre el total
- **THEN** se muestra el mensaje de la API, el cobro sigue abierto y se puede corregir el valor

#### Scenario: Salir sin cobrar
- **WHEN** se sale del cobro sin registrar el pago
- **THEN** el pedido sigue en la lista de espera

### Requirement: Conflictos y fallos durante el cobro
Si el pago termina en conflicto o sin respuesta, la pantalla SHALL recargar el pedido y continuar según su estado actual, de modo que caja sepa si el pago quedó registrado.

#### Scenario: El pedido cambió y sigue en espera
- **WHEN** la API responde 409 al pago y el pedido recargado sigue en `EN_ESPERA`
- **THEN** el cobro muestra las líneas y el total actuales, se avisa que el pedido cambió y no se cobra hasta que caja lo confirme de nuevo

#### Scenario: El pedido ya no está en espera
- **WHEN** la API responde 409 al pago y el pedido recargado está en `CANCELADO`
- **THEN** el cobro se cierra y se avisa el estado actual del pedido

#### Scenario: Pago registrado sin respuesta
- **WHEN** el pago se envía, se pierde la respuesta y el pedido recargado ya tiene un pago
- **THEN** se muestra el cambio de ese pago, igual que si la respuesta hubiera llegado

### Requirement: Entrega desde la pantalla
La pantalla SHALL mostrar los pedidos en `LISTO_PARA_RECOGER` con número, cliente, modalidad y líneas, y con el botón "Entregar". Esta lista SHALL seguir disponible mientras se registra, edita o cobra otro pedido.

#### Scenario: Pedido terminado por cocina
- **WHEN** cocina marca un pedido como listo
- **THEN** el pedido aparece en la lista de caja en la siguiente actualización

#### Scenario: Entrega
- **WHEN** se elige "Entregar" en un pedido listo
- **THEN** el pedido pasa a `ENTREGADO` y desaparece de la lista

#### Scenario: Entrega durante un registro
- **WHEN** hay un pedido nuevo a medio escribir y se entrega otro
- **THEN** la entrega se registra y el pedido nuevo conserva todo lo escrito

#### Scenario: Sin pedidos listos
- **WHEN** no hay pedidos listos
- **THEN** la sección lo indica con un mensaje
