# Spec Delta

## MODIFIED Requirements

### Requirement: Permisos por estación
La API SHALL permitir cada acción solo a la estación que le corresponde. Si la otra la intenta, SHALL responder con código 403 y `codigo` igual a `PERMISO_DENEGADO`, sin cambiar el pedido.

#### Scenario: Permisos de cada acción
- **WHEN** cada estación envía una solicitud válida
- **THEN** la API la atiende o la rechaza con código 403 según esta tabla:

| Acción | Solicitud | Caja | Cocina |
|---|---|:---:|:---:|
| Registrar | `POST /api/pedidos` | Sí | No |
| Editar | `PUT /api/pedidos/{id}` | Sí | No |
| Cancelar | `POST /api/pedidos/{id}/cancelar` | Sí | No |
| Registrar el pago | `POST /api/pedidos/{id}/pagar` | Sí | No |
| Entregar | `POST /api/pedidos/{id}/entregar` | Sí | No |
| Empezar a preparar | `POST /api/pedidos/{id}/empezar` | No | Sí |
| Marcar listo | `POST /api/pedidos/{id}/marcar-listo` | No | Sí |
| Ver el catálogo | `GET /api/catalogo` | Sí | Sí |
| Ver pedidos y su detalle | `GET /api/pedidos`, `GET /api/pedidos/{id}` | Sí | Sí |
| Ver el historial | `GET /api/pedidos/historial` | Sí | Sí |

#### Scenario: El permiso se comprueba primero
- **WHEN** cocina intenta cobrar un pedido que no existe, o con datos inválidos
- **THEN** la API responde con código 403, sin revelar si el pedido existe
