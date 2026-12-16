# Tasks

Los comandos `./mvnw` se ejecutan desde `backend/`. `./mvnw test` corre las pruebas sin Docker y `./mvnw verify` agrega las de integración.

## 1. Dominio: catálogo y precios

- [x] 1.1 Crear los enums de categoría, tamaño y adicional con sus recargos por categoría, y el catálogo con los 10 productos (decisión 2). Verificar con pruebas JUnit que productos, precios base y opciones coinciden con las tablas de `catalogo-y-precios`.
- [x] 1.2 Crear la línea de pedido con la validación de producto, tamaño, adicionales y cantidad, y el cálculo de precio unitario y subtotal. Verificar con pruebas JUnit los ejemplos de precio de la spec, cada caso de rechazo (incluidos adicional repetido y cantidades 0 y 100) y que el mensaje identifica el problema.

## 2. Dominio: pedido

- [x] 2.1 Crear el pedido con cliente, modalidad, líneas, total, número, fecha, estado y versión, y su registro y edición. Verificar con pruebas JUnit las validaciones de `registro-de-pedidos`, que el error de una línea indica su posición y que la edición recalcula los precios con un catálogo distinto sin cambiar número, fecha ni hora de registro.
- [x] 2.2 Agregar el pago en efectivo. Verificar con pruebas JUnit el pago con cambio, el exacto, el insuficiente por un peso, los valores ausentes, en 0 o negativos, y el pago repetido.
- [x] 2.3 Agregar las acciones cancelar, empezar, marcar listo y entregar, y la comprobación de la versión después de la del estado. Verificar con una prueba parametrizada todas las combinaciones de acción (incluidas editar y pagar) y estado, y que una acción rechazada no modifica el pedido.

## 3. Persistencia

- [x] 3.1 Crear la migración `V1` con las cuatro tablas de la decisión 3, quitar `db/migration/.gitkeep` y configurar `hibernate.jdbc.time_zone=UTC`. Verificar con `./mvnw verify` que `EstadoDelSistemaIT`, que usa la migración real, sigue pasando.
- [x] 3.2 Crear las entidades JPA con `@Version`, el puerto de repositorio y su adaptador con la conversión desde y hacia el dominio, y cambiar `ArranqueIT` a `ddl-auto=none` (decisión 9). Verificar con pruebas de integración que un pedido se guarda y se recupera igual, que cambiar solo las líneas incrementa la versión, que una versión desactualizada produce el error de pedido modificado, que los precios guardados no dependen del catálogo y que `ArranqueIT` pasa.
- [x] 3.3 Crear el puerto y el adaptador del número del día (decisión 5). Verificar con pruebas de integración que empieza en 1 en cada fecha, que 20 solicitudes simultáneas obtienen números distintos y consecutivos, y que una transacción deshecha no deja saltos.

## 4. Casos de uso y API

- [x] 4.1 Crear el formato común de errores (decisión 8) y desactivar `ACCEPT_FLOAT_AS_INT`. Crear el caso de uso y `GET /api/catalogo`. Verificar con pruebas de integración el catálogo completo y que `EstadoDelSistemaIT` sigue recibiendo 404 en las rutas inexistentes.
- [x] 4.2 Crear los casos de uso y endpoints para registrar y consultar un pedido, con el `Clock` inyectado. Verificar con pruebas de integración los escenarios de registro, validación y consulta, el cambio de día a medianoche de Colombia, que un rechazo no consume número, y los errores por JSON ilegible, cantidad 1.5, pedido inexistente y base de datos detenida.
- [x] 4.3 Crear el caso de uso y el endpoint para editar. Verificar con pruebas de integración los escenarios de edición, incluidos el pedido guardado con precios anteriores, la versión ausente y la desactualizada.
- [x] 4.4 Crear el caso de uso y el endpoint para pagar. Verificar con pruebas de integración los escenarios de `pago-en-efectivo`, incluidos el valor 13000.5 y el cobro de un pedido guardado con precios anteriores.
- [x] 4.5 Crear los casos de uso y endpoints para cancelar, empezar, marcar listo y entregar. Verificar con pruebas de integración el recorrido completo, la consulta de un pedido cancelado, y los rechazos con `ACCION_NO_PERMITIDA`, `PEDIDO_MODIFICADO` y `PEDIDO_NO_ENCONTRADO`.
- [x] 4.6 Crear el caso de uso y el endpoint del listado por estado. Verificar con pruebas de integración el filtro por uno y varios estados, los pedidos de días anteriores, el orden de llegada, la lista vacía y los rechazos por estado ausente, final o desconocido.
- [x] 4.7 Agregar al `README.md` el resumen de endpoints, un ejemplo de registro y pago, y la advertencia de que la API aún no tiene control de acceso. Verificar ejecutando el ejemplo tal como está escrito contra el backend en marcha.

## 5. Verificación integral y entrega

- [x] 5.1 Agregar pruebas de integración con solicitudes HTTP simultáneas: pagar y cancelar, dos ediciones, y la misma acción dos veces. Verificar que, en al menos 20 repeticiones de cada caso, una solicitud recibe 200, la otra 409 y el pedido queda sin datos mezclados.
- [x] 5.2 Quitar `allowEmptyShould(true)` y el comentario sobre paquetes vacíos de `ArquitecturaHexagonalTest`, porque las capas ya tienen clases. Verificar que las tres reglas pasan.
- [x] 5.3 Ejecutar `./mvnw verify` y, desde la raíz, `openspec validate pedidos-api --strict`. Verificar que ambos terminan sin errores y que cada escenario de `specs/` tiene al menos una prueba que lo cubre.
- [x] 5.4 Revisar con `git status` que no se incluyan `.env`, archivos generados ni cambios en `frontend/`, y hacer el commit `feat: agregar la API de pedidos con catálogo, pago y estados`. Verificar con `git show --stat` que contiene solo los archivos esperados.
