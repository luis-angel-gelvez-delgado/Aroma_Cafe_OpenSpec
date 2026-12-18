# Design

## Context

La motivación está en proposal.md (Why) y el comportamiento esperado en `specs/`. Del código actual influye lo siguiente:

- `GET /api/pedidos?estado=...` devuelve una lista completa de pedidos activos, ordenada por llegada. Las pantallas de trabajo la consultan cada 4 segundos.
- `pedido.fecha` guarda el día en Colombia, y el índice único `uk_pedido_fecha_numero` está ordenado por `(fecha, numero)`.
- Las tablas usan la collation `utf8mb4_0900_ai_ci`, la predeterminada de MySQL 8.4, que no distingue mayúsculas ni tildes.
- `ConfiguracionDeSeguridad` exige sesión en todo lo que no tiene regla propia, y las consultas quedan abiertas a las dos estaciones.
- `Encabezado` y `Avisos` inyectan `PedidosEnPantalla`, que consulta pedidos automáticamente desde que se crea. El historial no puede usarla.
- `Encabezado` ya pide confirmación si caja tiene un pedido a medio armar.

## Goals / Non-Goals

**Goals:**

- Que el historial sea una consulta más de la arquitectura actual, sin tocar las reglas ni los cambios de estado del pedido.
- Reutilizar en la pantalla el encabezado, los avisos y los textos de caja y cocina.

**Non-Goals:**

- Optimizar la búsqueda por nombre con índices de texto. El rango de fechas ya limita las filas.
- Guardar datos nuevos del pedido.

## Decisions

### 1. Un endpoint propio para el historial

`GET /api/pedidos/historial?desde=&hasta=&estado=&cliente=&pagina=`, en `ControladorDePedidos`. La ruta literal tiene prioridad sobre `/api/pedidos/{id}`.

```json
{ "pedidos": [ ... ], "pagina": 1, "totalDePaginas": 3, "totalDePedidos": 45 }
```

`desde` y `hasta` son obligatorios: la API no tiene que suponer qué día es "hoy" para quien consulta. El frontend ya calcula la fecha de Colombia en `formato.ts`.

*Alternativa:* ampliar `GET /api/pedidos` con los filtros. Tendría dos órdenes y dos formas de respuesta según los parámetros, y cambiaría el contrato que usan caja y cocina.

### 2. Los criterios se validan en el dominio

En `dominio` se agregan dos records, junto a `DatosDelPedido`:

- **`FiltroDelHistorial`** (`desde`, `hasta`, `estado`, `cliente`): comprueba las fechas con `DatosInvalidosException` y recorta el nombre. Un estado nulo significa todos, y un nombre nulo se guarda como texto vacío.
- **`PaginaDePedidos`** (`pedidos`, `pagina`, `totalDePaginas`, `totalDePedidos`).

`ConsultarPedidos` gana `historial(filtro, pagina)`, y `RepositorioDePedidos`, `buscarEnElHistorial(filtro, pagina, tamano)`. El servicio fija el tamaño en 20 y valida la página. El tipo `Page` de Spring Data no sale del adaptador de persistencia.

El máximo de 1.000.000 para la página evita que el desplazamiento supere el límite de un entero, que terminaría en un error 500.

Una fecha ausente la rechaza Spring con el formato común de errores, igual que el estado en el listado actual. El controlador lee las fechas con `@DateTimeFormat` y un patrón estricto de cuatro cifras para el año, porque un campo de fecha del navegador admite hasta seis.

### 3. Consulta con `LIKE` y la collation de la tabla

Una sola consulta JPQL en `PedidosJpa`, paginada con `Pageable`:

- **Fechas:** `p.fecha BETWEEN :desde AND :hasta`.
- **Estado:** `p.estado IN :estados`, con los seis si no se filtra. Evita un parámetro nulo.
- **Cliente:** `p.cliente LIKE :patron ESCAPE '!'`, donde el adaptador arma `%texto%` y antepone `!` a `%`, `_` y `!`. Un texto vacío da `%%`, que admite todos.
- **Orden:** `p.fecha DESC, p.numero DESC`. El par es único, así que el orden es siempre el mismo entre páginas, y el índice existente lo resuelve.

No se necesita una migración. Se comprobó en el MySQL del proyecto que `LIKE` encuentra "Muñoz" con "munoz" y "Ana José" con "JOSE".

*Alternativa:* `LOCATE`, que evita escapar comodines. Se descartó porque en la misma prueba no encontró los nombres con tilde ni con ñ.

### 4. La lista trae los pedidos completos

Cada elemento usa `RespuestaDePedido`, como los demás endpoints. "Ver detalle" se abre con esos datos, sin otra solicitud: es inmediato, no puede fallar y siempre coincide con la fila. Las líneas y los adicionales se cargan por lotes con el `@BatchSize` existente, así que una página no hace una consulta por pedido.

*Alternativa:* una lista resumida y `GET /api/pedidos/{id}` al abrir el detalle. Mostraría el estado más reciente, pero podría contradecir la fila y necesitaría su propia espera y sus errores. Con 20 pedidos por página el ahorro es mínimo.

### 5. Permisos sin reglas nuevas

La consulta queda cubierta por `anyRequest().authenticated()`, igual que las demás. No se agrega una regla en `ConfiguracionDeSeguridad`; las pruebas comprueban 200 para ambas estaciones y 401 sin sesión. La prueba que recorre los endpoints que modifican datos no cambia, porque este solo consulta.

En el frontend, `soloPara` pasa a aceptar una o más estaciones, y `/historial` usa `soloPara('CAJA', 'COCINA')`.

### 6. Una base común para el encabezado y los avisos

Se extrae una clase abstracta `Pantalla` con lo que usan `Encabezado` y `Avisos`: `ocupada`, `conectado`, `aviso`, `avisar()`, `cerrarAviso()` y `detener()`. Cada página provee la suya:

- `PedidosEnPantalla`, en caja y cocina, sin cambios de comportamiento.
- `HistorialEnPantalla`, en el historial. Nunca está ocupada ni marca pérdida de conexión, porque no consulta sola.

*Alternativa:* un encabezado propio para el historial. Duplicaría el cierre de sesión, que ya tiene resueltos los 401 tardíos y los dobles clics.

### 7. Estado de la pantalla de historial

`HistorialEnPantalla` guarda la última búsqueda enviada (filtros y página) y su resultado: cargando, página recibida o fallo.

- Cada búsqueda cancela la anterior, para que una respuesta tardía no reemplace a la nueva.
- "Anterior", "Siguiente" y "Reintentar" usan la última búsqueda enviada, no lo que haya escrito en los campos.
- Si la página pedida ya no existe y hay resultados, pide la última.
- Un error con `detail` muestra ese texto. Sin respuesta, usa un mensaje propio. Un 401 lo atiende el interceptor, sin aviso en la pantalla.

Los filtros no se guardan en la dirección: recargar vuelve a los pedidos de hoy.

### 8. Navegación desde el encabezado

El encabezado muestra "Historial" en caja y cocina, y "Volver a pedidos" en el historial. Ambos están junto a "Cerrar sesión".

- **Ida:** la confirmación actual se generaliza para recordar qué acción la pidió, con la pregunta y el botón correspondientes ("Sí, ir al historial"). Las reglas sobre qué es un pedido a medio armar no cambian.
- **Regreso:** navega a `/`, que ya lleva a cada estación a su pantalla. Así no hay que guardar la estación en memoria.

*Alternativa:* abrir el historial en otra pestaña, que conservaría el pedido a medio armar. Se descartó porque acumula pestañas y es incómodo en la tablet de cocina.

### 9. Ventana de detalle con `<dialog>`

Se usa el elemento nativo con `showModal()`, que bloquea el resto de la pantalla, atiende Escape y devuelve el foco, sin dependencias. El botón "Cerrar" queda fijo mientras el contenido se desplaza.

`DetalleDelPedido` gana una entrada opcional `conPrecios`, apagada por defecto, para agregar precio unitario y subtotal. Caja y cocina no cambian.

jsdom 31 no implementa `showModal()` ni `close()`. Las pruebas los sustituyen por una versión mínima que cambia `open` y emite `close`. Escape, el foco y el bloqueo del fondo se comprueban en el navegador.

### 10. Fecha y hora

Se agrega a `formato.ts` una función que muestra `registradoEn` como `17/12/2026, 10:05 a. m.`, siempre en `America/Bogota`. El número va solo, sin la fecha entre paréntesis que usan caja y cocina, porque la fecha ya está al lado.

## Risks / Trade-offs

- **[Un pedido nuevo desplaza las páginas mientras se consultan]** → Un pedido puede verse repetido al pasar de página. "Buscar" lo corrige. Solo ocurre si el rango incluye hoy.
- **[La lista puede quedar desactualizada]** → Es una consulta bajo demanda y la pantalla no permite acciones, así que no se puede actuar sobre un dato viejo.
- **[En el historial no se ven los pedidos que llegan]** → Cocina deja de ver su cola, y caja los pedidos listos, hasta volver. "Volver a pedidos" está siempre a la vista.
- **[Un rango de años con un nombre recorre todas sus filas]** → Con el volumen de una cafetería son pocas decenas de miles por año. Si llegara a ser lento, se puede limitar el rango.
- **[La búsqueda por nombre depende de la collation]** → Una prueba de integración con tildes y ñ falla si cambia.

## Migration Plan

Publicar backend y frontend juntos. No hay migraciones ni variables nuevas. Para revertir se vuelve a la versión anterior de ambos, sin pérdida de datos.
