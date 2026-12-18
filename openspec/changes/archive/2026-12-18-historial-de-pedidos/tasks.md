# Tasks

Los comandos `./mvnw` se ejecutan desde `backend/` y los `npm` desde `frontend/`. `./mvnw verify` corre todas las pruebas del backend y necesita Docker. `npm test -- --watch=false` corre las del frontend una vez.

## 1. Historial en el backend

- [x] 1.1 Crear `FiltroDelHistorial` y `PaginaDePedidos` en el dominio (decisión 2). Verificar con pruebas unitarias que se rechaza un rango al revés o sin alguna fecha, que se acepta un solo día, que el nombre se recorta y que un nombre nulo o de solo espacios equivale a no filtrar.
- [x] 1.2 Agregar `buscarEnElHistorial` al puerto de salida y su consulta en la persistencia (decisión 3). Verificar con pruebas de integración contra MySQL los filtros por separado y combinados, los dos extremos del rango, los nombres con tildes, ñ, mayúsculas, `%`, `_` y `!`, el orden entre dos días, y 45 pedidos en 3 páginas sin repetir ni omitir ninguno. Comprobar también que una página de 20 pedidos no hace una consulta por pedido.
- [x] 1.3 Agregar `historial` a `ConsultarPedidos`, al servicio y al controlador (decisiones 1 y 2). Verificar con pruebas de la API todos los escenarios de `specs/historial-de-pedidos/spec.md`, incluidos los 400 por fechas ausentes, vacías, inexistentes como `2026-02-30` o con un año de cinco cifras, por un estado desconocido y por las páginas 0, 1000001 y `abc`. Verificar también que `GET /api/pedidos/{id}` y `GET /api/pedidos?estado=...` siguen respondiendo igual.
- [x] 1.4 Agregar el historial a las pruebas de permisos (decisión 5). Verificar que caja y cocina reciben 200 con el mismo contenido, y que sin sesión la respuesta es 401 con `SESION_REQUERIDA`.
- [x] 1.5 Agregar el endpoint a la tabla de la API en `README.md`, con sus parámetros y la forma de la respuesta. Verificar con una solicitud real que los parámetros documentados funcionan tal como están escritos.

## 2. Base común en el frontend

- [x] 2.1 Extraer la clase abstracta `Pantalla` y hacer que `Encabezado` y `Avisos` dependan de ella (decisión 6). Verificar que todas las pruebas existentes pasan sin modificarlas.
- [x] 2.2 Agregar la consulta del historial a `ApiDePedidos` con sus tipos, y la fecha y hora de Colombia a `formato.ts` (decisión 10). Verificar con pruebas la ruta y los parámetros enviados, que no se envían el estado ni el cliente si están vacíos, el fallo a los 10 segundos sin respuesta, y el formato de una hora de la mañana, una de la tarde y una cuyo día en UTC es el siguiente.
- [x] 2.3 Agregar a `DetalleDelPedido` la entrada `conPrecios` (decisión 9). Verificar con pruebas que muestra precio unitario y subtotal solo cuando está activa.

## 3. Pantalla de historial

- [x] 3.1 Crear la ruta `/historial` con `soloPara('CAJA', 'COCINA')` y `HistorialEnPantalla` (decisiones 5 y 7), con la consulta inicial de hoy, la lista, la espera y los fallos. Verificar con pruebas los escenarios de "Pedidos del día al abrir", "Lista de pedidos del historial", "Espera y fallos de la consulta", "Sin actualización automática" y "Rutas protegidas por estación".
- [x] 3.2 Agregar los filtros y el cambio de página. Verificar con pruebas los escenarios de "Filtros de la pantalla" y "Cambio de página", y que cada campo con error lo indica a los lectores de pantalla.
- [x] 3.3 Agregar la ventana "Ver detalle" (decisión 9). Verificar con pruebas los escenarios de "Detalle del pedido", "Pago en el detalle" y "Solo lectura", que se abre sin enviar otra solicitud y que al cerrarla siguen la página y los filtros.
- [x] 3.4 Agregar "Historial" y "Volver a pedidos" al encabezado, con la confirmación generalizada (decisión 8). Verificar con pruebas los escenarios de "Ida al historial y regreso", "Confirmación al ir al historial con un pedido a medio armar" y "Cierre desde el historial", que las consultas automáticas terminan al ir al historial, y que las pruebas del cierre de sesión siguen pasando.
- [x] 3.5 Agregar `/historial` a la tabla de pantallas de `README.md`, y explicar que no se actualiza sola y qué muestra al abrirse. Verificar siguiendo la guía tal como está escrita.

## 4. Verificación integral y entrega

- [x] 4.1 Recorrer el historial en el navegador contra el backend real, con caja y cocina en navegadores distintos. Verificar que un pedido entregado y uno cancelado aparecen en ambas estaciones con su detalle correcto, que los filtros y las páginas funcionan con más de 20 pedidos, que Escape cierra el detalle, que el fondo no se puede usar mientras está abierto, que el foco vuelve a "Ver detalle", que un doble toque en "Historial" no confirma la pregunta, y que iniciar sesión en otro equipo lleva a `/login` en la siguiente búsqueda.
- [x] 4.2 Comprobar el diseño. Verificar a 1366×768, 1024×768 y 768×1024 que `/historial`, el detalle, `/caja` y `/cocina` no tienen desplazamiento horizontal, que los controles nuevos miden al menos 44 píxeles de alto, y que el detalle de un pedido con 15 líneas se puede recorrer con "Cerrar" a la vista.
- [x] 4.3 Ejecutar `./mvnw verify`, `npm test -- --watch=false`, `npm run build` y, desde la raíz, `openspec validate historial-de-pedidos --strict`. Verificar que terminan sin errores y que cada escenario de `specs/` está cubierto por una prueba o por una comprobación de 4.1 o 4.2.
- [x] 4.4 Revisar con `git status` y `git diff` que no haya contraseñas, `.env` ni archivos generados, y hacer el commit `feat: agregar el historial de pedidos con filtros y detalle`. Verificar con `git show --stat` que contiene solo los archivos esperados.
