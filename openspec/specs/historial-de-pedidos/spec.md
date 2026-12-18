# historial-de-pedidos Specification

## Purpose

Permite consultar los pedidos de cualquier fecha y estado, incluidos los entregados y los cancelados, para revisar las ventas del día o resolver una duda sobre un pedido anterior.

## Requirements

### Requirement: Consulta del historial
La API SHALL devolver con `GET /api/pedidos/historial` los pedidos registrados en un rango de fechas, en cualquier estado. Cada pedido SHALL tener los mismos datos que su consulta individual, incluidos los de su pago si existe. La consulta MUST NOT modificar ningún pedido.

#### Scenario: Pedidos en todos los estados
- **WHEN** hay un pedido de hoy en cada uno de los seis estados y se consulta el historial de hoy
- **THEN** la API responde con código 200 y los seis pedidos, incluidos el entregado y el cancelado

#### Scenario: Pedido entregado
- **WHEN** el historial incluye un pedido de 13000 pagado con 20000 y ya entregado
- **THEN** aparece en `ENTREGADO`, con sus líneas y precios, total 13000, valor recibido 20000 y cambio 7000

#### Scenario: Pedido cancelado
- **WHEN** el historial incluye un pedido cancelado
- **THEN** aparece en `CANCELADO`, con sus líneas y su total, e indica que no tiene pago

#### Scenario: Precios de la venta
- **WHEN** el historial incluye un pedido guardado con un precio distinto del vigente en el catálogo
- **THEN** se devuelven el nombre y los precios con que se guardó

### Requirement: Rango de fechas
La consulta SHALL recibir `desde` y `hasta`, obligatorios y con formato `AAAA-MM-DD`, e incluir los pedidos cuya fecha en Colombia esté entre ambos, contando los dos extremos.

#### Scenario: Un solo día
- **WHEN** se consulta con `desde` y `hasta` iguales a 2026-12-17
- **THEN** aparecen todos los pedidos del 17/12/2026 y ninguno de otra fecha

#### Scenario: Varios días
- **WHEN** hay pedidos del 15, 16, 17 y 18/12/2026 y se consulta del 2026-12-16 al 2026-12-17
- **THEN** aparecen solo los del 16 y el 17

#### Scenario: Pedido registrado de noche
- **WHEN** se registra un pedido el 17/12/2026 a las 23:30, hora de Colombia, y se consulta el 2026-12-17
- **THEN** el pedido aparece

#### Scenario: Pedido pagado al día siguiente
- **WHEN** un pedido se registra el 16/12/2026 y se paga el 17/12/2026
- **THEN** aparece al consultar el 2026-12-16 y no al consultar el 2026-12-17

#### Scenario: Fechas ausentes o inválidas
- **WHEN** falta `desde` o `hasta`, está vacía, no existe en el calendario o no tiene el formato
- **THEN** la API responde con código 400 y `codigo` igual a `DATOS_INVALIDOS`

#### Scenario: Rango al revés
- **WHEN** `desde` es posterior a `hasta`
- **THEN** la API responde con código 400 y el `detail` indica que la fecha inicial no puede ser posterior a la final

### Requirement: Filtro por estado
La consulta SHALL aceptar un `estado` opcional, que puede ser cualquiera de los seis. Sin él, SHALL incluir todos.

#### Scenario: Solo cancelados
- **WHEN** se consulta con `estado=CANCELADO`
- **THEN** aparecen solo los pedidos cancelados del rango

#### Scenario: Estado desconocido
- **WHEN** se consulta con un estado que no existe
- **THEN** la API responde con código 400 y `codigo` igual a `DATOS_INVALIDOS`

### Requirement: Filtro por nombre del cliente
La consulta SHALL aceptar un `cliente` opcional e incluir solo los pedidos cuyo nombre de cliente contiene ese texto, sin distinguir mayúsculas, tildes ni la ñ de la n. Los espacios al inicio y al final se descartan, y un texto vacío equivale a no filtrar.

#### Scenario: Parte del nombre
- **WHEN** hay pedidos de "Ana José", "Joseline" y "Marta", y se consulta con `cliente=jose`
- **THEN** aparecen los de "Ana José" y "Joseline"

#### Scenario: Sin tildes ni ñ
- **WHEN** hay un pedido de "Muñoz" y se consulta con `cliente=MUNOZ`
- **THEN** el pedido aparece

#### Scenario: Caracteres especiales
- **WHEN** se consulta con `cliente=%` o con `cliente=_`
- **THEN** aparecen solo los pedidos cuyo nombre contiene ese carácter

#### Scenario: Solo espacios
- **WHEN** se consulta con un `cliente` de solo espacios
- **THEN** aparecen los pedidos de todos los clientes

### Requirement: Filtros combinados
La consulta SHALL incluir solo los pedidos que cumplen a la vez todos los filtros recibidos.

#### Scenario: Fechas, estado y cliente
- **WHEN** se consulta un rango con `estado=ENTREGADO` y `cliente=marta`
- **THEN** aparecen solo los pedidos entregados de Marta registrados en ese rango

#### Scenario: Ninguna coincidencia
- **WHEN** ningún pedido cumple los filtros
- **THEN** la API responde con código 200, una lista vacía y un total de 0 pedidos y 0 páginas

### Requirement: Orden del historial
El historial SHALL ordenar los pedidos del más reciente al más antiguo: primero por fecha y, en la misma fecha, por número, ambos de mayor a menor.

#### Scenario: Pedidos de dos días
- **WHEN** hay pedidos 1 y 2 del 16/12/2026, y 1 y 2 del 17/12/2026
- **THEN** aparecen en este orden: 2 y 1 del 17, y 2 y 1 del 16

### Requirement: Páginas del historial
La consulta SHALL devolver como máximo 20 pedidos por página, junto con el número de la página, el total de páginas y el total de pedidos que cumplen los filtros. `pagina` es opcional, empieza en 1 y vale 1 si no se envía.

#### Scenario: Varias páginas
- **WHEN** 45 pedidos cumplen los filtros y se consultan las páginas 1, 2 y 3
- **THEN** se reciben 20, 20 y 5 pedidos, sin repetir ni omitir ninguno, con un total de 45 pedidos y 3 páginas

#### Scenario: Página posterior a la última
- **WHEN** hay 3 páginas y se consulta la 4
- **THEN** la API responde con código 200, una lista vacía y los mismos totales

#### Scenario: Página inválida
- **WHEN** `pagina` no es un entero entre 1 y 1000000
- **THEN** la API responde con código 400 y `codigo` igual a `DATOS_INVALIDOS`
