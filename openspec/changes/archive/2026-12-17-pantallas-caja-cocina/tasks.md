# Tasks

Los comandos `npm` se ejecutan desde `frontend/`. `npm test -- --watch=false` corre todas las pruebas una vez.

## 1. Base compartida

- [x] 1.1 Crear los tipos de la API y `ApiDePedidos`, con el catálogo, el listado por estados, la consulta, el registro, la edición y las cinco acciones, todas con límite de 10 segundos. Verificar con pruebas el método, la ruta y el cuerpo de cada solicitud, y que una sin respuesta falla a los 10 segundos.
- [x] 1.2 Crear el formato de pesos, los textos en español de los códigos de la API y el número del pedido con su fecha (decisión 9). Verificar con pruebas que 13000 se muestra como `$13.000`, que cada código tiene su texto, y los tres escenarios de "Pedidos de otra fecha", incluido el de otra zona horaria.
- [x] 1.3 Definir en `styles.css` las variables y los estilos base de botones, campos, tarjetas y avisos (decisión 10). Verificar que `npm run build` termina sin advertencias de tamaño y que `/estado` se sigue viendo bien.

## 2. Sincronización

- [x] 2.1 Crear `PedidosEnPantalla` con la actualización automática (decisiones 2 y 3). Verificar con pruebas y reloj simulado los escenarios de "Actualización automática" y "Pérdida de conexión": carga inicial, siguiente consulta a los 4 segundos de la respuesta, respuesta lenta, vuelta a la pestaña, cierre de la pantalla, fallo y recuperación.
- [x] 2.2 Agregar el envío de acciones con el bloqueo de la pantalla y la pausa de 1 segundo (decisión 4). Verificar con pruebas que dos llamadas seguidas envían una sola solicitud, que los botones se liberan 1 segundo después del éxito y de inmediato tras un error, que una consulta automática no bloquea, y que una consulta atrasada no reemplaza el resultado de una acción.
- [x] 2.3 Agregar el tratamiento de los resultados y el aviso (decisión 5). Verificar con pruebas cada fila de la tabla, los tres escenarios de "Conflicto al cambiar un pedido", que la pantalla sigue bloqueada durante la recarga, que la acción no se repite sola, y que el aviso sobrevive a una actualización automática y tiene un rol accesible.

## 3. Cocina

- [x] 3.1 Crear la ruta `/cocina` con la cola, las tarjetas y los botones "Empezar" y "Listo". Verificar con pruebas por la ruta los escenarios de `pantalla-de-cocina` que no dependen del tamaño, el doble toque en "Empezar" y en "Listo", y un 409 que quita el pedido de la cola.
- [x] 3.2 Ajustar el diseño para tablet. Verificar en el navegador, contra el backend, que a 768×1024 y a 1024×768 no hay desplazamiento horizontal, que los botones miden al menos 64 píxeles de alto y que un nombre de cliente de 100 caracteres no rompe la tarjeta.

## 4. Caja: listas y entrega

- [x] 4.1 Crear la ruta `/caja` con las listas de pedidos en espera y listos para entregar, y la acción "Entregar". Hacer que `/` lleve a `/caja` y que `pagina-estado.spec.ts` abra `/estado`. Verificar con pruebas el contenido y el orden de las listas, los mensajes de lista vacía, la entrega y la redirección.
- [x] 4.2 Agregar la cancelación con confirmación en la tarjeta. Verificar con pruebas que se envía solo al confirmar, que el pedido sale de la lista y el aviso tras un 409.

## 5. Caja: registro y edición

- [x] 5.1 Crear la selección de producto, tamaño, adicionales y cantidad a partir del catálogo. Verificar con pruebas las opciones de cada categoría con sus recargos, que una bebida sin tamaño no se puede agregar, los límites de cantidad, y el fallo del catálogo con su botón para reintentar.
- [x] 5.2 Crear el formulario de nuevo pedido con cliente, modalidad y líneas. Verificar con pruebas el cuerpo enviado, cada dato faltante, el límite de 100 caracteres, agregar y quitar líneas, el formulario vacío tras registrar, y que conserva lo escrito tras un 400 y tras un registro sin respuesta.
- [x] 5.3 Agregar la edición con el mismo formulario (decisión 6). Verificar con pruebas los escenarios de "Edición desde la pantalla", incluidos los dos conflictos, que una actualización automática no cambia lo que se edita, que el pedido nuevo a medio escribir se conserva, y que las acciones de la lista de espera se desactivan mientras la edición está abierta.

## 6. Caja: cobro

- [x] 6.1 Crear el cobro con el valor recibido y el cambio, y abrirlo desde "Cobrar" y después de registrar. Verificar con pruebas los escenarios de "Cobro desde la pantalla", incluidos `20.000`, los valores no válidos, el 422 y que el cambio sigue visible tras una actualización automática.
- [x] 6.2 Agregar al cobro el tratamiento de conflictos y fallos. Verificar con pruebas los tres escenarios de "Conflictos y fallos durante el cobro".
- [x] 6.3 Ajustar el diseño de caja para PC y tablet. Verificar en el navegador que a 1366×768 el área de trabajo y las listas están lado a lado, y que a 1024×768 y 768×1024 todo se puede usar sin desplazamiento horizontal.

## 7. Verificación integral y entrega

- [x] 7.1 Actualizar la sección del frontend en `README.md` con las rutas `/caja`, `/cocina` y `/estado`, y la advertencia de que aún no hay control de acceso. Verificar siguiendo la guía tal como está escrita.
- [x] 7.2 Recorrer el flujo completo contra el backend real con caja y cocina abiertas a la vez: registrar, editar, cobrar, empezar, marcar listo y entregar, y cancelar otro pedido. Verificar que cada cambio aparece en la otra pantalla en 5 segundos o menos, que cobrar en una pestaña de caja un pedido ya cancelado en otra muestra el aviso, y que al detener y volver a arrancar el backend el aviso de conexión aparece y desaparece solo.
- [x] 7.3 Ejecutar `npm test -- --watch=false`, `npm run build` y, desde la raíz, `openspec validate pantallas-caja-cocina --strict`. Verificar que terminan sin errores y que cada escenario de `specs/` está cubierto por una prueba o por una comprobación manual de 3.2, 6.3 o 7.2.
- [x] 7.4 Revisar con `git status` que no haya archivos generados ni cambios en `backend/`, y hacer el commit `feat: agregar las pantallas de caja y cocina`. Verificar con `git show --stat` que contiene solo los archivos esperados.

## 8. Pausa tras un conflicto

- [x] 8.1 Extender la pausa de 1 segundo a las acciones que terminan en 409 (decisión 4). Verificar con pruebas que los botones se liberan 1 segundo después de la recarga, se haya podido recargar o no, que un doble toque en "Empezar" con un 409 no marca el pedido como listo, y que los demás fallos siguen liberándolos de inmediato.

## 9. Pedido por pasos

- [x] 9.1 Convertir la selección de producto en pasos, con el botón para volver y la pausa contra dobles toques (decisión 7). Verificar con pruebas los escenarios de "Armado de una línea por pasos", "Opciones según el catálogo" y "Volver al paso anterior".
- [x] 9.2 Mostrar el resumen en todos los pasos y pedir cliente y modalidad en el último. Verificar con pruebas los escenarios de "Resumen del pedido" y "Registro desde la pantalla", incluido que se conserva lo escrito tras un 400 y tras un registro sin respuesta.
- [x] 9.3 Adaptar la edición a los pasos. Verificar con pruebas los escenarios de "Edición desde la pantalla", incluidos los dos conflictos y el paso conservado del pedido nuevo.
- [x] 9.4 Ajustar el diseño. Verificar en el navegador, a 1366×768, 1024×768 y 768×1024, que no hay desplazamiento horizontal, que las tarjetas miden al menos 96 píxeles de alto y que el resumen se ve en todos los pasos, también con 10 líneas.
- [x] 9.5 Registrar, editar y cobrar un pedido desde el navegador contra el backend real. Ejecutar las pruebas, el build y, desde la raíz, `openspec validate pantallas-caja-cocina --strict`, y hacer el commit. Verificar que todo termina sin errores.
