# Proposal

## Why

La API ya registra, cobra y sigue los pedidos, pero solo se puede usar con solicitudes HTTP escritas a mano. Este cambio agrega las dos pantallas con las que caja y cocina harán ese trabajo, que es lo que permite reemplazar el cuaderno.

## What Changes

- **Caja** (`/caja`), diseñada para PC y adaptable a tablet:
  - Nuevo pedido por pasos a partir del catálogo (categoría, producto, tamaño, adicionales y cantidad), con los tamaños y adicionales válidos para cada producto.
  - Pedidos en espera, con edición y cancelación.
  - Cobro con valor recibido y cambio.
  - Pedidos listos para entregar.
- **Cocina** (`/cocina`), diseñada para tablet: una sola cola con los pedidos pagados y en preparación, por orden de pago, con botones grandes de "Empezar" y "Listo".
- Ambas pantallas se actualizan solas cada 4 segundos, avisan si pierden la conexión y conservan lo último que mostraron.
- Los botones se desactivan mientras una petición está en curso.
- Si la API responde 409, la pantalla recarga el pedido y avisa.
- La dirección raíz (`/`) lleva a `/caja`. Hoy lleva a `/estado` de forma provisional. La página de estado sigue en `/estado`.

### Supuestos aprobados

`docs/alcance-v1.md` no precisa estos puntos. Se aprobaron así el 17/12/2026:

| Tema | Supuesto |
|---|---|
| Total antes de registrar | El formulario muestra el precio base y los recargos, pero no el total, porque el alcance fija que solo el backend calcula precios. El total aparece al registrar. |
| Después de registrar | Se abre el cobro de ese pedido. Caja puede salir sin cobrar y el pedido queda en espera. |
| Cambio | Se muestra al confirmar el pago, con el valor que calcula la API, y sigue visible hasta que caja lo cierra. |
| Cambiar las opciones de una línea | Se quita la línea y se agrega otra. La cantidad sí se cambia en la misma línea, en el resumen. |
| Datos del cliente | El nombre y la modalidad se piden en un último paso, después de pulsar "Continuar". |
| Pasos al editar | La edición usa los mismos pasos que el registro. Para corregir solo el nombre o la modalidad se pulsa "Continuar". |
| Doble toque entre pasos | El formulario ignora los toques durante 400 ms después de cambiar de paso, para que un doble toque no elija algo en el siguiente. |
| Confirmación | Solo se pide al cancelar un pedido. |
| Conflicto al editar | El formulario carga los datos actuales del pedido y descarta los cambios sin guardar. |
| Toques dobles | Los botones siguen desactivados 1 segundo después de una acción aplicada o de un conflicto (409). "Empezar" se convierte en "Listo" en el mismo lugar y la API responde en milisegundos: sin esta pausa, un doble toque marcaría como listo un pedido recién empezado, y los pedidos no retroceden. |
| Fecha junto al número | Se muestra en todo pedido que no sea del día, no solo en los que están en espera, porque dos pedidos de fechas distintas pueden coincidir en cocina con el mismo número. |
| Dirección raíz | Lleva a `/caja`, hasta que el inicio de sesión dirija a cada estación a su pantalla. |

### Fuera del alcance

- `autenticacion-por-estacion`: inicio de sesión, sesión única y permisos. Hasta entonces cualquiera puede abrir ambas pantallas, por lo que el sistema no debe usarse en la cafetería.
- `historial-de-pedidos`: pedidos del día, historial con filtros y "Ver detalle". Un pedido entregado o cancelado desaparece de las pantallas.
- Cambios en `backend/`. La API actual cubre todo lo que necesitan las pantallas.
- Uso en teléfonos, funcionamiento sin conexión y avisos sonoros.
- Lo excluido en `docs/alcance-v1.md`, como impresión, notas libres u otros medios de pago.

## Capabilities

### New Capabilities

- `pantalla-de-caja`: registro, edición, cancelación, cobro y entrega de pedidos desde la estación de caja.
- `pantalla-de-cocina`: cola de preparación y avance de los pedidos desde la estación de cocina.
- `sincronizacion-de-pantallas`: lo que comparten las pantallas de trabajo para mantenerse al día con el sistema: actualización automática, envío único de las acciones, conflictos, fallos de conexión y pedidos de otra fecha.

### Modified Capabilities

Ninguna. `estado-del-sistema` conserva sus requisitos: la página de estado no cambia y la redirección desde la raíz no forma parte de su spec.

## Impact

- **Código:** solo `frontend/`. Dos rutas nuevas y el código que comparten.
- **API:** se usa tal como está, sin cambios.
- **Dependencias:** ninguna nueva.
- **Pruebas existentes:** `pagina-estado.spec.ts` abre la página desde la raíz y pasará a abrir `/estado`.
- **Documentación:** la sección del frontend en `README.md` explica cómo abrir cada pantalla.
