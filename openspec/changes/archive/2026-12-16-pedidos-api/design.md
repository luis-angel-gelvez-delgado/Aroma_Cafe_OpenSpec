# Design

## Context

La motivación está en proposal.md (Why) y el comportamiento esperado en `specs/`. Del código actual influye lo siguiente:

- Los paquetes hexagonales existen pero están vacíos, y `ArquitecturaHexagonalTest` ya vigila sus dependencias. El dominio no puede usar Spring ni JPA; la capa de aplicación sí puede usar Spring.
- No hay ninguna migración y Hibernate solo valida el esquema (`ddl-auto=validate`).
- Las pruebas de integración usan Testcontainers con MySQL 8.4 y `HttpClient` del JDK.
- Spring Boot 4.1.3 trae Hibernate 7.4 y Jackson 3.1.

## Goals / Non-Goals

**Goals:**

- Que todas las reglas de negocio vivan en el dominio y se prueben sin Spring ni base de datos.
- Que la garantía de "solo se aplica una" se cumpla con solicitudes realmente simultáneas, comprobada contra MySQL.

**Non-Goals:**

- Preparar roles o permisos. Llegan con `autenticacion-por-estacion`.
- Guardar un historial de transiciones. El alcance solo pide la hora de registro y la del pago.

## Decisions

### 1. Reparto por capas

```
dominio                     Pedido, Linea, Pago, Catalogo, Producto,
                            enums (Categoria, Tamano, Adicional, Modalidad, EstadoPedido)
                            y excepciones de negocio
aplicacion
  puerto.entrada            casos de uso: consultar catálogo, registrar, editar,
                            pagar, cambiar estado, consultar y listar
  puerto.salida             RepositorioDePedidos, NumeradorDelDia
  (servicios)               @Service y @Transactional
adaptador
  entrada.web               controladores, DTO y traducción de errores
  salida.persistencia       entidades JPA, separadas del dominio, y su conversión
configuracion               Clock y Catalogo como beans
```

`Pedido` es el único que cambia su estado, con métodos como `pagar`, `cancelar` o `empezar`. Cada transición comprueba su estado de origen allí, no en los controladores.

Las entidades JPA son clases distintas de las del dominio. *Alternativa:* anotar el dominio con JPA. Ahorra la conversión, pero incumple la regla de arquitectura ya establecida.

### 2. Catálogo en código, sin tabla

Los 10 productos y las reglas por categoría están en el dominio. `Catalogo` se recibe como dependencia, así que las pruebas pueden usar otro con precios distintos. Los identificadores 1 a 10 son parte del contrato y no se reutilizan.

*Alternativa:* una tabla `producto` llenada por migración. El alcance fija que cambiar un precio exige publicar una versión, por lo que la tabla solo agregaría una segunda fuente de verdad frente a los enums.

### 3. Modelo de datos (`V1`)

| Tabla | Columnas principales |
|---|---|
| `pedido` | `id` autoincremental, `fecha`, `numero`, `cliente`, `modalidad`, `estado`, `total`, `registrado_en`, `valor_recibido`, `cambio`, `pagado_en`, `version` |
| `linea_pedido` | `id`, `pedido_id`, `posicion`, `producto_id`, `nombre_producto`, `tamano`, `cantidad`, `precio_unitario` |
| `linea_pedido_adicional` | `linea_id`, `adicional` |
| `contador_diario` | `fecha` (clave primaria), `ultimo_numero` |

- `UNIQUE (fecha, numero)` en `pedido`, e índice por `estado` para el listado.
- Las tres columnas del pago admiten nulos: están todas o ninguna. `tamano` es nulo en panadería.
- Sin `UNIQUE (pedido_id, posicion)`: al editar, Hibernate inserta las líneas nuevas antes de borrar las anteriores y la restricción fallaría.
- El dinero es `BIGINT` y `long`, en pesos enteros.
- Los enums se guardan como `VARCHAR` con `@JdbcTypeCode(SqlTypes.VARCHAR)`. Sin esa anotación, Hibernate espera el tipo `ENUM` de MySQL y la validación del esquema puede fallar. Con `VARCHAR`, agregar un valor no obliga a modificar la tabla.

### 4. Bloqueo optimista con la versión a la vista del cliente

`@Version` por sí solo detecta dos transacciones simultáneas, pero no a quien actúa sobre una pantalla con datos viejos: su solicitud leería la versión actual y pasaría. Por eso la versión viaja en cada respuesta y vuelve en el cuerpo de la edición y de cada acción.

Dentro de una transacción:

1. Se carga el pedido. Si no existe, 404.
2. El dominio comprueba el estado (`ACCION_NO_PERMITIDA`) y después la versión recibida (`PEDIDO_MODIFICADO`).
3. Se aplica el cambio y se guarda con `saveAndFlush`. Hibernate agrega `WHERE version = ?` y, si otra transacción se adelantó, falla y se responde `PEDIDO_MODIFICADO`.

Tres detalles condicionan la implementación:

- **Las líneas pertenecen al pedido en JPA** (`@OneToMany` unidireccional con `@JoinColumn`). Con `mappedBy`, una edición que solo cambia las líneas no incrementaría la versión.
- **Dos ediciones simultáneas pueden terminar en un interbloqueo de MySQL** y no en un fallo de versión: insertar líneas bloquea la fila del pedido por la clave foránea y después ambas intentan actualizarla. MySQL cancela una. Al guardar una modificación, el adaptador traduce `ConcurrencyFailureException`, que cubre ambos casos, a `PEDIDO_MODIFICADO`.
- **Se usa `saveAndFlush` y no `save`**, para que el conflicto aparezca dentro del adaptador y la respuesta lleve la versión ya incrementada.

*Alternativas:* cabeceras `ETag` e `If-Match`, más estándar pero más incómodas de usar desde las pantallas y de explicar en los errores; bloqueo pesimista, descartado en el alcance.

### 5. Número del día con una tabla contador

Al registrar, en la misma transacción que guarda el pedido:

```sql
INSERT INTO contador_diario (fecha, ultimo_numero) VALUES (?, 1)
ON DUPLICATE KEY UPDATE ultimo_numero = ultimo_numero + 1;
SELECT ultimo_numero FROM contador_diario WHERE fecha = ?;
```

La fila queda bloqueada hasta confirmar, así que los registros simultáneos esperan su turno y, si uno falla, su número se deshace. El pedido se valida antes de pedir el número, para no retener el bloqueo sin necesidad.

*Alternativa:* `MAX(numero) + 1` con reintentos. Evita una tabla, pero obliga a repetir la transacción cada vez que dos registros coinciden.

### 6. Fechas y horas

- Un `Clock` inyectado permite probar el cambio de día. La fecha del pedido se calcula con `America/Bogota`, sin depender de la zona del servidor.
- Los instantes se guardan en UTC (`DATETIME(6)`, `hibernate.jdbc.time_zone=UTC`) y la API los devuelve en ISO 8601 con `Z`. Se recortan a milisegundos al crearlos, para que el registro y las consultas posteriores devuelvan el mismo valor.
- `fecha` se devuelve aparte, como `2026-12-16`, para que las pantallas no tengan que convertir zonas horarias.

### 7. Contrato de la API

| Método y ruta | Cuerpo | Respuesta |
|---|---|---|
| `GET /api/catalogo` | | 200, productos con sus opciones |
| `POST /api/pedidos` | `cliente`, `modalidad`, `lineas` | 201, pedido |
| `GET /api/pedidos?estado=` | | 200, lista de pedidos |
| `GET /api/pedidos/{id}` | | 200, pedido |
| `PUT /api/pedidos/{id}` | `version` y los datos del registro | 200, pedido |
| `POST /api/pedidos/{id}/pagar` | `version`, `valorRecibido` | 200, pedido |
| `POST /api/pedidos/{id}/cancelar`, `/empezar`, `/marcar-listo`, `/entregar` | `version` | 200, pedido |

Ejemplo de pedido pagado:

```json
{
  "id": 41,
  "numero": 7,
  "fecha": "2026-12-16",
  "registradoEn": "2026-12-16T15:04:05.120Z",
  "estado": "PAGADO",
  "version": 1,
  "cliente": "Marta",
  "modalidad": "PARA_LLEVAR",
  "lineas": [
    {
      "productoId": 4,
      "producto": "Latte",
      "tamano": "GRANDE",
      "adicionales": ["DESLACTOSADA", "SHOT_EXTRA"],
      "cantidad": 1,
      "precioUnitario": 13000,
      "subtotal": 13000
    }
  ],
  "total": 13000,
  "pago": {
    "valorRecibido": 20000,
    "cambio": 7000,
    "pagadoEn": "2026-12-16T15:05:10.480Z"
  }
}
```

`pago` es `null` mientras no se pague y `tamano` es `null` en panadería. En la solicitud, cada línea lleva `productoId`, `tamano`, `adicionales` y `cantidad`. Dos líneas idénticas se aceptan y se conservan por separado.

### 8. Validación y errores

- **Las reglas se validan solo en el dominio**, que produce el mensaje en español. No se agrega Bean Validation, porque repetiría en los DTO reglas que el dominio necesita de todos modos.
- **Los DTO usan tipos que admiten nulos** (`Integer`, `Long`, `List`), para distinguir un dato ausente de un 0 y detectar adicionales repetidos antes de convertirlos en conjunto.
- **Se desactiva `ACCEPT_FLOAT_AS_INT` de Jackson.** Viene activado y convertiría en silencio un pago de 13000.5 en 13000.
- **Un solo `@RestControllerAdvice`**, que extiende `ResponseEntityExceptionHandler`, arma los `ProblemDetail` con la propiedad `codigo`. Esa clase base conserva el 404 de las rutas inexistentes, que `EstadoDelSistemaIT` ya comprueba, y los 405 y 415. Los tres llevan el código `SOLICITUD_NO_ADMITIDA`, distinto de `PEDIDO_NO_ENCONTRADO`, para no confundir una ruta mal escrita con un pedido que no existe. Los fallos inesperados se registran en el log y devuelven un mensaje genérico.

### 9. Pruebas

- **Dominio:** JUnit sin Spring. Cubre precios, opciones por categoría y todas las combinaciones de acción y estado.
- **API, persistencia y concurrencia:** pruebas `*IT` contra MySQL real con `HttpClient`, como las existentes. Las de concurrencia lanzan solicitudes a la vez y repiten el caso varias veces, porque una sola ejecución puede no coincidir en el tiempo.
- **`ArranqueIT` necesita un ajuste.** Arranca la aplicación con migraciones de prueba que no crean las tablas de pedidos, así que `ddl-auto=validate` fallará en cuanto existan entidades. Esa clase pasará a usar `ddl-auto=none`, ya que comprueba Flyway y no el esquema. Las demás pruebas usan la migración real y mantienen `validate`.

## Risks / Trade-offs

- **[La API no tiene control de acceso hasta `autenticacion-por-estacion`]** → No usar el sistema en la cafetería hasta entonces. El `README.md` lo advierte.
- **[Un doble clic al registrar crea dos pedidos, porque un registro no tiene versión previa]** → Las pantallas deberán desactivar el botón mientras esperan la respuesta. El pedido sobrante se puede cancelar.
- **[Un conflicto obliga a repetir la acción]** → Con una sesión por estación será poco frecuente, y `codigo` permite a la pantalla recargar el pedido y avisar.
- **[`V1` no se puede modificar una vez aplicada en otro equipo]** → Revisar el esquema antes del commit. Cualquier corrección posterior va en una `V2`.
- **[El listado por estado no tiene paginación]** → Solo devuelve pedidos activos, que en una cafetería pequeña son pocos. Los finalizados quedan para `historial-de-pedidos`, con paginación.

## Migration Plan

`V1` se aplica sola al arrancar el backend y crea tablas nuevas sin tocar datos. Para volver atrás en desarrollo, se regresa a la versión anterior del código y se recrea la base de datos con `docker compose down -v`, lo que borra todos los datos locales.
