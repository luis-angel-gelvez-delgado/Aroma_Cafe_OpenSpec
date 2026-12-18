# Tasks

Los comandos `./mvnw` se ejecutan desde `backend/` y los `npm` desde `frontend/`. `./mvnw verify` corre todas las pruebas del backend y necesita Docker. `npm test -- --watch=false` corre las del frontend una vez.

## 1. Cuentas y sesión en el backend

- [x] 1.1 Agregar `spring-boot-starter-security` y crear las dos cuentas desde la configuración, con su validación (decisión 2). Agregar `CAJA_PASSWORD` y `COCINA_PASSWORD` vacías a `.env.example`, y las contraseñas de prueba en `src/test/resources/config/application.yml`. Verificar con pruebas que el arranque falla con una contraseña ausente, vacía, de 7 o de 73 caracteres, que el error nombra la variable sin mostrar el valor, y que las pruebas corren sin `.env`.
- [x] 1.2 Crear `ConfiguracionDeSeguridad` con los tres endpoints de `/api/sesion`, CSRF, la cookie y el plazo de 12 horas (decisiones 3, 5 y 8), y los errores 401 y 403 con el formato común (decisión 7). Adaptar `PruebaDeApi`, `EstadoDelSistemaIT` y `BaseDeDatosDetenidaIT` para iniciar sesión. Verificar con pruebas los escenarios de "Inicio de sesión", "Duración de la sesión", "Cierre de sesión", "Consulta de la sesión actual", "Sesión obligatoria" y "Protección contra solicitudes de otros sitios", que la cookie es `HttpOnly` y `SameSite=Strict`, y que las pruebas anteriores siguen pasando.
- [x] 1.3 Limitar cada cuenta a una sesión (decisión 4). Verificar con pruebas los cuatro escenarios de "Una sola sesión por cuenta", que la sesión reemplazada recibe 401 con `SESION_REQUERIDA` y no un 200, y que con su cookie `GET /api/health` y `GET /api/sesion` responden 200.

## 2. Permisos en el backend

- [x] 2.1 Agregar los permisos por método y ruta (decisión 6). Verificar con pruebas cada celda de la tabla de "Permisos por estación", que un 403 no cambia el pedido, que cocina recibe 403 al cobrar un pedido inexistente o con datos inválidos, y los escenarios de 404, 405 y 415 de `errores-de-la-api`, con y sin sesión.
- [x] 2.2 Agregar la prueba que recorre los endpoints que modifican datos y falla si alguno no rechaza a exactamente una estación. Verificar que falla al quitar temporalmente la regla de `entregar`, y que pasa al restaurarla.
- [x] 2.3 Actualizar `README.md`: contraseñas en `.env` y cómo cambiarlas, endpoints de la sesión, estación que puede usar cada endpoint, ejemplos con sesión y token en PowerShell y en bash, y la advertencia sobre HTTPS en lugar de la de falta de control de acceso. Verificar ejecutando los dos ejemplos tal como están escritos.

## 3. Sesión en el frontend

- [x] 3.1 Crear el servicio `Sesion` (decisión 9). Verificar con pruebas el método, la ruta y el cuerpo de cada solicitud, que `iniciar()` consulta la sesión antes de enviar las credenciales, que el `POST` lleva la cabecera `X-XSRF-TOKEN` y que cada solicitud falla a los 10 segundos sin respuesta.
- [x] 3.2 Crear la pantalla `/login`. Verificar con pruebas los escenarios de "Formulario de inicio de sesión" y de "Inicio de sesión rechazado o sin respuesta", salvo los de tamaño.
- [x] 3.3 Agregar las guardas y la redirección de la raíz, y adaptar `PantallaDePrueba` y las pruebas existentes. Verificar con pruebas los escenarios de "Pantalla de cada estación" y "Rutas protegidas por estación", y que no se consultan pedidos cuando la guarda rechaza la ruta.
- [x] 3.4 Agregar el interceptor y el tratamiento del 401 en `PedidosEnPantalla`. Verificar con pruebas los escenarios de "Regreso al inicio cuando la sesión termina" y el de sesión terminada en `sincronizacion-de-pantallas`, con un 401 en la consulta automática, en una acción y en el catálogo.
- [x] 3.5 Agregar el encabezado con "Cerrar sesión" a caja y cocina (decisión 10). Verificar con pruebas el cierre, el fallo sin respuesta y que el botón se desactiva durante una acción.
- [x] 3.6 Pedir confirmación al cerrar sesión solo si hay un pedido nuevo a medio armar (decisión 10). Verificar con pruebas todos los escenarios de "Confirmación al cerrar con un pedido a medio armar", cada dato que la activa por separado (línea agregada, producto elegido, cliente y modalidad), y que un nombre de solo espacios o haber elegido solo una categoría no la activan.
- [x] 3.7 Actualizar la sección del frontend en `README.md` con `/login`, la pantalla de cada estación y la ventana privada para probar ambas en un PC, y quitar la advertencia de falta de control de acceso. Verificar siguiendo la guía tal como está escrita.

## 4. Verificación integral y entrega

- [x] 4.1 Recorrer el sistema en el navegador contra el backend real, con caja y cocina en navegadores distintos. Verificar el flujo completo de un pedido, que iniciar sesión como caja en un tercer navegador lleva al primero a `/login` con el aviso en 5 segundos o menos, que se puede volver a entrar después de cerrar la sesión sin recargar la página, que recargar conserva la sesión, que "Atrás" no abre la pantalla tras cerrarla, que cerrar sesión con un pedido a medio armar pide confirmación y que un doble toque en "Cerrar sesión" no la confirma, y que reiniciar el backend lleva a `/login`.
- [x] 4.2 Comprobar el diseño. Verificar a 1366×768, 1024×768 y 768×1024 que `/login`, `/caja` y `/cocina` no tienen desplazamiento horizontal, y que los controles de `/login` y los botones "Cerrar sesión", "Sí, cerrar sesión" y "No" miden al menos 44 píxeles de alto.
- [x] 4.3 Ejecutar `./mvnw verify`, `npm test -- --watch=false`, `npm run build` y, desde la raíz, `openspec validate autenticacion-por-estacion --strict`. Verificar que terminan sin errores y que cada escenario de `specs/` está cubierto por una prueba o por una comprobación de 4.1 o 4.2.
- [x] 4.4 Revisar con `git status` y `git diff` que no haya contraseñas, `.env` ni archivos generados, y hacer el commit `feat: agregar el inicio de sesión y los permisos por estación`. Verificar con `git show --stat` que contiene solo los archivos esperados.
