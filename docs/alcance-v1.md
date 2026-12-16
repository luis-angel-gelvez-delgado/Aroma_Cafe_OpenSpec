# Café Aroma: alcance de la v1

Aprobado el 15/12/2026.

Café Aroma es una cafetería pequeña que hoy toma los pedidos de mostrador en un cuaderno. La v1 lo reemplaza por un sistema para registrar pedidos, cobrarlos en efectivo y seguir su estado hasta la entrega. Al cliente se le llama en persona cuando su pedido está listo.

Este documento reúne lo acordado para toda la v1. Cuando una capacidad ya tenga su spec en `openspec/specs/`, la spec es la referencia.

## Usuarios y acceso

Hay dos cuentas, una por estación: **caja** y **cocina**. Se crean al instalar el sistema. Cada cuenta admite una sola sesión activa: un inicio de sesión nuevo cierra la sesión anterior de esa cuenta. No hay un cierre a los 5 minutos de inactividad.

| Acción | Caja | Cocina |
|---|:---:|:---:|
| Registrar, editar y cancelar pedidos | Sí | No |
| Registrar el pago | Sí | No |
| Empezar a preparar y marcar listo | No | Sí |
| Entregar | Sí | No |
| Ver pedidos del día, historial y detalle | Sí | Sí |

Los permisos se validan también en el backend.

## Flujo del pedido

```
 (nuevo) --caja--> [EN_ESPERA] --caja: pago--> [PAGADO] --cocina--> [EN_PREPARACION]
                       |                                                  |
                       | caja                                             | cocina
                       v                                                  v
                  [CANCELADO]             [ENTREGADO] <--caja-- [LISTO_PARA_RECOGER]
```

- Un pedido solo se puede editar o cancelar en `EN_ESPERA`.
- Cocina solo recibe pedidos pagados. El estado se llama `PAGADO`, también en pantalla.
- Ningún pedido retrocede de estado.
- Los pedidos en espera no impiden que caja registre otros, y siguen visibles los días siguientes hasta que se paguen o se cancelen.
- Un pedido cancelado no se borra; queda en el historial.
- Si dos acciones cambian el mismo pedido a la vez, solo se aplica una.

## Datos del pedido

- Nombre del cliente, en texto libre.
- "Para llevar" o "consumir en el local". Es obligatorio y se elige una vez para todo el pedido, no por producto.
- Una o más líneas con producto, tamaño, adicionales y cantidad. El mismo producto con opciones distintas va en otra línea.
- Un número corto para llamar al cliente, que se reinicia cada día según la hora de Colombia y es independiente del identificador técnico. Si un pedido en espera no es del día, se muestra la fecha junto al número.

## Catálogo y precios

El catálogo es fijo. Cambiar un producto o un precio requiere publicar una nueva versión del sistema. Los precios están en pesos colombianos, sin decimales.

| ID | Producto | Categoría | Precio base |
|---|---|---|---|
| 1 | Espresso | Bebida caliente | $4.000 |
| 2 | Americano | Bebida caliente | $4.500 |
| 3 | Capuchino | Bebida caliente | $6.500 |
| 4 | Latte | Bebida caliente | $7.000 |
| 5 | Chocolate Caliente | Bebida caliente | $6.000 |
| 6 | Frappé de Café | Bebida fría | $10.000 |
| 7 | Té Helado | Bebida fría | $7.000 |
| 8 | Croissant | Panadería | $5.000 |
| 9 | Muffin de Arándanos | Panadería | $5.500 |
| 10 | Sándwich de Jamón y Queso | Panadería | $9.500 |

El precio base corresponde al tamaño más pequeño de cada categoría. El tamaño es obligatorio en las bebidas.

| Opción | Bebidas calientes | Bebidas frías | Panadería |
|---|---|---|---|
| Pequeño | +$0 | No existe | Tamaño único |
| Mediano | +$1.500 | +$0 | Tamaño único |
| Grande | +$3.000 | +$1.500 | Tamaño único |
| Deslactosada | +$1.000 | +$1.000 | No aplica |
| Shot extra | +$2.000 | +$2.000 | No aplica |
| Sin azúcar | +$0 | No aplica | No aplica |

**Precio de la línea** = (precio base + tamaño + adicionales) × cantidad.

- Latte Grande con shot extra y deslactosada: 7.000 + 3.000 + 2.000 + 1.000 = **$13.000**.
- Frappé Grande: 10.000 + 1.500 = **$11.500**.

La pantalla solo ofrece las opciones válidas para cada categoría. El backend las valida de nuevo y es el único que calcula precios. Cada línea guarda sus adicionales y el precio cobrado, de modo que los pedidos anteriores no cambian con el catálogo.

## Pago

- Solo en efectivo.
- Caja ingresa el valor recibido y el sistema calcula el cambio. Si el valor no cubre el total, el pago se rechaza y el pedido sigue en `EN_ESPERA`.
- Se guardan el valor recibido, el cambio y la hora del pago.

## Pantallas

- **Caja** (diseñada para PC, adaptable a tablet): nuevo pedido, pedidos en espera, cobro y pedidos listos para entregar.
- **Cocina** (diseñada para tablet): pedidos pagados y en preparación por orden de llegada, con botones grandes de "Empezar" y "Listo".
- **Pedidos del día e historial** (ambas estaciones, solo lectura): filtros por rango de fechas, estado y nombre del cliente, con paginación.
- **Ver detalle:** botón de cada pedido del historial que abre una ventana pequeña con número, estado, fecha y hora, cliente, "para llevar" o "consumir en el local", productos con tamaño, adicionales, cantidad y precio, total, valor recibido y cambio. Si no se pagó, indica "Sin pago registrado".

Las pantallas de trabajo se actualizan solas cada 3 a 5 segundos.

## Decisiones técnicas

| Tema | Decisión |
|---|---|
| Estructura | Monorepo con `backend/` y `frontend/` |
| Backend | Java 21, Spring Boot 4.1, Maven, Spring Data JPA, arquitectura hexagonal |
| Base de datos | MySQL con Docker Compose, migraciones con Flyway, credenciales en `.env` |
| Frontend | Angular, una sola aplicación con rutas por rol |
| Seguridad | Spring Security, sesión con cookie |
| Actualización de pantallas | Polling |
| API | Un endpoint por acción, errores con `ProblemDetail` |
| Concurrencia | Bloqueo optimista con `@Version` en el pedido |
| Reglas de tamaños y adicionales | Enums del dominio |

## Entrega en cinco cambios

| Orden | Cambio de OpenSpec | Contenido |
|---|---|---|
| 1 | `bootstrap-monorepo` | Estructura de ambos proyectos, MySQL, Flyway y estado del sistema |
| 2 | `pedidos-api` | Catálogo, pedidos, precios, pago y estados, solo en el backend |
| 3 | `pantallas-caja-cocina` | Pantallas de trabajo de caja y cocina. Los botones de acción se desactivan mientras la petición está en curso, para evitar el doble envío. Si la API responde 409, la pantalla recarga el pedido y avisa al usuario |
| 4 | `autenticacion-por-estacion` | Inicio de sesión, sesión única y permisos por estación |
| 5 | `historial-de-pedidos` | Pedidos del día, historial con filtros y "Ver detalle" |

Hasta completar el cambio 4 la API no tiene control de acceso, por lo que el sistema no debe usarse en la cafetería.

## Fuera de alcance

- Otros medios de pago, devoluciones, cierre de caja y facturación
- Pantallas para editar productos, precios o usuarios, y cuentas por persona
- Notas libres en el pedido
- Pantalla para el cliente, notificaciones e impresión
- Reportes, inventario, clientes registrados, domicilios y varias sedes
