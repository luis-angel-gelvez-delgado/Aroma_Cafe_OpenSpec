# Design

## Context

La motivación está en proposal.md (Why) y el comportamiento esperado en `specs/`. Del código actual influye lo siguiente:

- El frontend usa Angular 22.3 con componentes standalone y signals. Solo tiene la página de estado, y `styles.css` está vacío.
- En Angular 22, `OnPush` es la detección de cambios por defecto y los formularios con signals (`@angular/forms/signals`) son API pública estable.
- Las pruebas corren con Vitest y jsdom 31, que no implementa `showModal()` de `<dialog>`.
- `GET /api/pedidos` acepta varios estados y ya devuelve los pedidos completos, por orden de registro o de pago. Las pantallas no reordenan.
- Toda acción devuelve el pedido actualizado, con su versión nueva.
- El servidor de desarrollo redirige `/api` al backend, así que no hace falta CORS.

## Goals / Non-Goals

**Goals:**

- Que la actualización automática, el envío único y los conflictos se resuelvan en un solo lugar para ambas pantallas.
- Que los casos de tiempo (consultas atrasadas, doble toque, falta de respuesta) se prueben con un reloj simulado.

**Non-Goals:**

- Preparar sesiones, guardas de ruta o roles. Llegan con `autenticacion-por-estacion`.
- Una librería de componentes o de estado. Son dos pantallas, y los signals de Angular alcanzan.
- Validar en el frontend todas las reglas del backend. Solo se comprueba lo que evita un envío inútil.

## Decisions

### 1. Organización del código

```
src/app/
  pedidos/    lo compartido: tipos de la API, ApiDePedidos (HTTP), PedidosEnPantalla
              (estado y sincronización), avisos, textos, formato de pesos y número del pedido
  caja/       página, formulario de pedido, listas y cobro
  cocina/     página y tarjeta de pedido
  estado/     sin cambios
```

`/caja` y `/cocina` se cargan con `loadComponent`, para que cada estación descargue solo su pantalla. `/` redirige a `/caja`.

Los tipos de la API se escriben a mano. *Alternativa:* generarlos desde OpenAPI. El backend no publica ese documento y son pocos tipos.

### 2. Un servicio por pantalla con el estado de los pedidos

`PedidosEnPantalla` se provee en el componente de cada página, no en la raíz, así que nace y muere con ella. Recibe los estados que muestra la pantalla: caja usa `EN_ESPERA` y `LISTO_PARA_RECOGER`; cocina, `PAGADO` y `EN_PREPARACION`. Expone como signals los pedidos, si ya cargó, si hay conexión, si está ocupada y el aviso actual.

Cada pantalla hace una sola consulta por ciclo con todos sus estados. Caja separa el resultado en sus dos listas.

Cuando llega un pedido actualizado, por una acción o por una recarga:

- si su estado pertenece a la pantalla, reemplaza al anterior en el mismo lugar o se agrega al final;
- si no, se quita.

### 3. Actualización automática

- Cada ciclo consulta, espera la respuesta y programa el siguiente 4 segundos después. Con un intervalo fijo, una respuesta lenta acumularía consultas.
- Cada solicitud, automática o no, tiene un límite de 10 segundos.
- Al volver a estar visible el documento (`visibilitychange`), se consulta de inmediato si no hay otra en curso. Los navegadores frenan los temporizadores de las pestañas ocultas y de las tablets bloqueadas.
- **Consultas atrasadas:** un contador aumenta cuando la pantalla aplica un resultado de acción o de recarga. Si cambió entre el envío y la respuesta de una consulta, su resultado se descarta y se consulta de nuevo. *Alternativa:* comparar la versión de cada pedido, pero no sirve para los que ya salieron de la pantalla.

*Alternativa:* `httpResource`. Simplifica la lectura, pero el descarte, el ciclo tras la respuesta y conservar los datos tras un error habría que agregarlos por fuera.

### 4. Una acción a la vez por pantalla

Todas las peticiones que registran o cambian un pedido pasan por un mismo método del servicio:

1. Si la pantalla está ocupada, no hace nada. Esta comprobación, y no solo `disabled`, es la que impide el doble envío: un segundo clic puede llegar antes de que Angular actualice el botón.
2. Marca la pantalla como ocupada y cierra el aviso anterior.
3. Envía la petición y trata el resultado (decisión 5).
4. Libera la pantalla: 1 segundo después si se aplicó o si hubo un conflicto (409), porque en ambos casos puede aparecer otra acción en el mismo lugar; de inmediato en los demás fallos.

El bloqueo es de toda la pantalla y no por pedido. Así la pausa protege también cuando un pedido sale de la lista y otro ocupa su lugar bajo el dedo. Cada estación la atiende una persona, por lo que no se pierde nada real.

### 5. Resultado de cada acción

| Resultado | Qué hace la pantalla |
|---|---|
| 2xx | Aplica el pedido devuelto |
| 409 (`ACCION_NO_PERMITIDA` o `PEDIDO_MODIFICADO`) | Recarga con `GET /api/pedidos/{id}`, lo aplica y avisa con su número y estado actual |
| 404 (`PEDIDO_NO_ENCONTRADO`) | Muestra el `detail` y consulta la lista |
| Otro error con `codigo` | Muestra el `detail` |
| Sin respuesta, o error sin `codigo` | No se sabe si se aplicó. Recarga el pedido y avisa; en un registro, consulta la lista y pide revisarla |

- **La pantalla sigue ocupada hasta que termina la recarga**, para que no se actúe sobre datos viejos. Tras un 409 se suma la pausa de la decisión 4.
- **La presencia de `codigo` distingue una respuesta de la API** de un 502 o 504 de un intermediario, que no dice si la petición llegó.
- **La acción nunca se repite sola.** Si la respuesta se perdió, la versión impide que un segundo intento se aplique dos veces. El registro no tiene versión, y por eso es el único caso que pide revisar la lista.
- El método devuelve el pedido resultante, recargado o no. El cobro y la edición lo usan para decidir si siguen abiertos, se cierran o muestran el cambio.

*Alternativa:* un interceptor HTTP. Vería el 409, pero no sabe qué pantalla está abierta ni qué hacer con el pedido recargado.

### 6. Distribución de la pantalla de caja

Un área de trabajo muestra una de tres vistas: nuevo pedido, edición o cobro. Las listas están siempre a la vista, al lado en PC y debajo en tablet.

- **El nuevo pedido se oculta con `hidden`, sin destruirse**, al abrir una edición o un cobro. Así conserva lo escrito y el paso en que estaba.
- **La edición usa el mismo componente de formulario en otra instancia**, con una copia del pedido. El cobro también trabaja sobre una copia. Las actualizaciones automáticas no los tocan, y si el pedido cambió, la versión de la copia provoca el 409. Tras un conflicto, si sigue en espera, la edición vuelve a las tarjetas con los datos actuales.
- **La cancelación se confirma en la misma tarjeta**, con "Sí, cancelar" y "No".

*Alternativa:* ventanas modales con `<dialog>`. Taparían los pedidos listos para entregar, y jsdom no permite probarlas sin simular el elemento.

### 7. Formulario de pedido por pasos

- Los datos de cliente, modalidad y líneas viven en un formulario con signals. La línea que se está armando (producto, tamaño, adicionales y cantidad) es un estado aparte hasta que se agrega.
- El paso actual es un signal (`categoria`, `producto`, `tamano`, `opciones` o `datos`), no una ruta. Con rutas, el botón "Atrás" del navegador y el pedido oculto complicarían conservar lo escrito.
- Saltarse el tamaño depende de que el producto no tenga tamaños en el catálogo, no de que sea de panadería.
- **Tras cambiar de paso, el formulario ignora los toques durante 400 ms.** Sin esta pausa, un doble toque en "Latte" elegiría también un tamaño, y uno en "Continuar" podría registrar el pedido.
- El título de cada paso recibe el foco al llegar a él, para los lectores de pantalla.
- El resumen va al lado del paso si el área de trabajo mide 800 píxeles o más, y arriba si mide menos. Tiene una altura máxima con desplazamiento propio, para no empujar las tarjetas ni las listas, y al agregar una línea se desplaza hasta ella.
- Tamaños, adicionales y recargos salen del catálogo, sin reglas por categoría en el frontend. Solo se escriben allí los textos en español de cada código, como `PEQUENO` → "Pequeño".
- Las líneas aparecen numeradas, porque los errores de la API dicen "Línea 2: …".
- No se calcula ningún precio. El total y el cambio son siempre los que devuelve la API.

*Alternativa:* todo en una sola pantalla, como se hizo primero. Muestra demasiadas opciones a la vez.

*Alternativa:* mostrar un total estimado. Es cómodo para caja, pero duplica la regla de precios y podría mostrar un valor distinto del cobrado.

### 8. Valor recibido

Es un campo de texto con `inputmode="numeric"`. Acepta dígitos, con puntos solo como separador de miles (`20000` o `20.000`). Con `type="number"`, el navegador puede leer `20.000` como 20.

La pantalla no compara el valor con el total: lo hace la API, que responde 422 con el mensaje.

### 9. Formato de pesos y fechas

- Pesos: `$` seguido del número con formato `es-CO` (`$13.000`). El formato de moneda de `Intl` agrega un espacio y no coincide con el del alcance.
- La fecha del día se calcula con `Intl.DateTimeFormat` y `America/Bogota`, y se compara como texto con `fecha`. Esa fecha nunca se convierte a `Date`: JavaScript interpreta `2026-12-16` como medianoche UTC, que en Colombia es el día 15.

### 10. Estilos

CSS propio, con colores, espacios y tamaños en variables dentro de `styles.css`. Caja pasa de dos columnas a una por debajo de 1200 píxeles. Los controles miden al menos 44 píxeles de alto y los botones de cocina, 64. Los botones usan `touch-action: manipulation`, para que un doble toque no amplíe la pantalla.

*Alternativa:* Angular Material. Agrega una dependencia y habría que adaptar sus tamaños para cocina.

### 11. Pruebas

- **Servicio:** Vitest con `HttpTestingController` y reloj simulado. Cubre ciclos, consultas atrasadas, ocupación, pausa y cada fila de la decisión 5.
- **Pantallas:** a través de la ruta, como `pagina-estado.spec.ts`, buscando los elementos por su texto o su rol.
- **Navegador:** jsdom no calcula la distribución. Los tamaños y el recorrido completo se comprueban a mano contra el backend real.

## Risks / Trade-offs

- **[Las pantallas no tienen control de acceso hasta `autenticacion-por-estacion`]** → No usar el sistema en la cafetería hasta entonces. El `README.md` mantiene la advertencia.
- **[Un registro sin respuesta puede terminar en un pedido duplicado si caja lo repite]** → El aviso pide revisar la lista, que se actualiza en ese momento. El sobrante se puede cancelar. Evitarlo del todo exigiría un identificador de solicitud en la API.
- **[Caja no ve el total hasta registrar]** → El pedido queda en espera y se puede editar o cancelar si el cliente cambia de idea.
- **[Con la red lenta, una acción bloquea la pantalla hasta 20 segundos, sumando la recarga]** → Solo ocurre cuando el sistema no responde, y en ese caso las demás acciones también fallarían.
- **[El reloj del dispositivo puede estar mal]** → Solo afecta si se muestra la fecha junto al número. El número y la fecha los asigna el backend.
- **[Sin pruebas automáticas en un navegador real]** → El recorrido manual de las tareas cubre distribución y toques.

## Migration Plan

No hay datos que migrar. El cambio se publica con el frontend y se revierte volviendo a la versión anterior, sin tocar el backend ni la base de datos.
