# Proposal

## Why

Cuando un pedido se entrega o se cancela, desaparece de las pantallas y ya no hay dónde consultarlo: ni qué se vendió hoy, ni cuánto cambio se devolvió en un pedido que el cliente reclama. Este cambio agrega esa consulta para las dos estaciones y completa la v1 aprobada en `docs/alcance-v1.md`.

## What Changes

- **Consulta en la API:** un endpoint nuevo de solo lectura devuelve los pedidos de cualquier estado, incluidos los entregados y los cancelados, con filtros por rango de fechas, estado y nombre del cliente, y por páginas.
- **Pantalla `/historial`:** la misma para caja y cocina. Al abrirse muestra los pedidos del día; con los filtros se consultan días anteriores.
- **"Ver detalle":** botón de cada pedido que abre una ventana pequeña con sus datos, productos con adicionales y precios, total, valor recibido y cambio, o "Sin pago registrado".
- **Navegación:** botón "Historial" en las pantallas de caja y cocina, y botón "Volver a pedidos" en el historial.
- **Permisos:** ambas estaciones pueden consultar. Sin sesión, la API responde 401 y la pantalla lleva a `/login`, como en el resto del sistema.

Ningún endpoint existente cambia. `GET /api/pedidos?estado=...` sigue siendo la lista de pedidos activos de las pantallas de trabajo.

### Supuestos por aprobar

`docs/alcance-v1.md` no precisa estos puntos:

| Tema | Supuesto |
|---|---|
| Pedidos del día e historial | Son una sola pantalla. Los pedidos del día son el historial con el rango de hoy, que es el que se abre por defecto. |
| Fecha que se filtra | La del registro del pedido en Colombia, la misma que acompaña a su número. Un pedido registrado ayer y pagado hoy aparece en el día de ayer. |
| Estados | Aparecen los seis, también los activos. Se filtra por uno o por todos. |
| Nombre del cliente | Busca el texto en cualquier parte del nombre, sin distinguir mayúsculas, tildes ni la ñ: "munoz" encuentra "Muñoz". |
| Orden y páginas | Del más reciente al más antiguo, 20 por página. El tamaño no se puede cambiar. |
| Actualización | No se actualiza sola, porque no es una pantalla de trabajo. "Buscar" repite la consulta. |
| Pedido a medio armar en caja | Ir al historial lo pierde, así que se pide la misma confirmación que al cerrar sesión. |

### Fuera del alcance

- Cualquier acción sobre un pedido desde el historial: cobrar, editar, cancelar, entregar o cambiar su estado.
- Totales del día, reportes, cierre de caja, exportar e imprimir.
- Buscar por número, producto, valor o modalidad, y elegir el orden o el tamaño de la página.
- Registro de quién hizo cada acción y de la hora de cada cambio de estado. El sistema no guarda esos datos.
- Conservar los filtros al recargar la página o al volver a entrar.
- Borrar o archivar pedidos antiguos.

## Capabilities

### New Capabilities

- `historial-de-pedidos`: consulta en la API de los pedidos de cualquier estado, con filtros y por páginas.
- `pantalla-de-historial`: pantalla de solo lectura para ambas estaciones, con filtros, páginas y la ventana "Ver detalle".

### Modified Capabilities

- `acceso-por-estacion`: la tabla de permisos incluye la consulta del historial para ambas estaciones.
- `pantalla-de-inicio-de-sesion`: `/historial` se abre con la sesión de cualquiera de las dos estaciones y también tiene "Cerrar sesión".
- `sincronizacion-de-pantallas`: la regla de mostrar la fecha solo en pedidos de otro día queda limitada a caja y cocina, porque el historial muestra siempre la fecha y la hora.

## Impact

- **Backend:** consulta nueva en el dominio, los puertos, el servicio, la persistencia y el controlador de pedidos. La configuración de seguridad no cambia.
- **Base de datos:** sin migraciones. El índice único por fecha y número ya sirve para el rango y el orden.
- **Frontend:** ruta `/historial` con su guarda, y cambios en el encabezado, los avisos y el detalle del pedido, que se comparten con caja y cocina.
- **Dependencias:** ninguna nueva.
- **Documentación:** `README.md` agrega el endpoint y la pantalla.
