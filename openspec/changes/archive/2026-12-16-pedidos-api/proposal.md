# Proposal

## Why

La base del monorepo ya arranca y se conecta a MySQL, pero todavía no sabe nada de pedidos. Este cambio agrega al backend las reglas de negocio que reemplazan el cuaderno (qué se vende, cuánto cuesta, cómo se cobra y en qué estado va cada pedido), para que las pantallas del cambio siguiente solo tengan que usarlas.

## What Changes

- La API publica el catálogo fijo de 10 productos, con los tamaños y adicionales válidos para cada uno y sus precios.
- Caja puede registrar un pedido con cliente, modalidad ("para llevar" o "consumir en el local") y una o más líneas. El pedido recibe un número corto que se reinicia cada día.
- Un pedido en espera se puede editar o cancelar.
- El backend valida las opciones y calcula todos los precios. Cada línea conserva lo que se cobró, aunque el catálogo cambie después.
- Se registra el pago en efectivo: el sistema calcula el cambio y rechaza un valor que no cubre el total.
- Un pedido pagado avanza a en preparación, listo para recoger y entregado, sin saltos ni retrocesos.
- Si dos acciones cambian el mismo pedido a la vez, o una parte de datos viejos, solo se aplica una y la otra recibe un error de conflicto.
- Se puede consultar un pedido y listar los pedidos activos por estado, que es lo que necesitarán las pantallas de caja y cocina.
- Todos los errores de la API tienen el mismo formato, con un código estable y un mensaje en español.
- Se crean las primeras tablas de la base de datos.

### Supuestos aprobados

`docs/alcance-v1.md` no precisa estos puntos. Se aprobaron así el 16/12/2026:

| Tema | Supuesto |
|---|---|
| Nombre del cliente | Es obligatorio y admite hasta 100 caracteres. |
| Cantidad por línea | De 1 a 99. |
| "Orden de llegada" en cocina | Se ordena por la hora del pago, que es cuando el pedido llega a cocina. Un pedido de ayer pagado hoy no se adelanta a los que ya esperaban. |
| Edición | Todas las líneas se calculan de nuevo con los precios vigentes al editar. |
| Listado por estado | Se incluye en este cambio, limitado a los pedidos activos, para que `pantallas-caja-cocina` no tenga que modificar el backend. |

### Fuera del alcance

Lo cubren los cambios siguientes:

- `pantallas-caja-cocina`: todas las pantallas. Este cambio no modifica `frontend/`.
- `autenticacion-por-estacion`: inicio de sesión y permisos. Hasta entonces, cualquiera que llegue a la API puede ejecutar cualquier acción, por lo que el sistema no debe usarse en la cafetería.
- `historial-de-pedidos`: listado de pedidos entregados y cancelados, filtros por fecha y cliente, y paginación.

Tampoco se incluyen otros medios de pago, devoluciones, notas libres, edición del catálogo ni el resto de lo excluido en `docs/alcance-v1.md`.

## Capabilities

### New Capabilities

- `catalogo-y-precios`: productos a la venta, opciones válidas por categoría y cálculo del precio de cada línea.
- `registro-de-pedidos`: registro, número del día, edición y consulta de un pedido.
- `pago-en-efectivo`: cobro de un pedido en espera y cálculo del cambio.
- `seguimiento-de-pedidos`: estados del pedido, transiciones permitidas, acciones simultáneas y listado de pedidos activos.
- `errores-de-la-api`: formato común de los errores que devuelve la API.

### Modified Capabilities

Ninguna. `estado-del-sistema` conserva sus requisitos.

## Impact

- **Código:** solo `backend/`, en las capas de dominio, aplicación y adaptadores, que hoy están vacías.
- **API:** endpoints nuevos bajo `/api/catalogo` y `/api/pedidos`. `GET /api/health` no cambia.
- **Base de datos:** primera migración (`V1`), con las tablas de pedidos. No hay datos previos que migrar.
- **Pruebas existentes:** `ArranqueIT` usa migraciones propias sin las tablas de pedidos y necesita un ajuste para seguir pasando (ver design.md).
- **Dependencias:** ninguna nueva.
- **Documentación:** `README.md` incorpora un resumen de la API.
