## MODIFIED Requirements

### Requirement: Pérdida de conexión
Si una actualización falla, la pantalla SHALL conservar los últimos pedidos mostrados, avisar que pueden estar desactualizados y seguir intentándolo. El aviso SHALL desaparecer cuando una actualización termine bien. Una respuesta 401 no es una pérdida de conexión: la pantalla SHALL dejar de consultar, sin mostrar este aviso.

#### Scenario: El sistema deja de responder
- **WHEN** una actualización falla o pasa 10 segundos sin respuesta
- **THEN** los pedidos siguen a la vista, con un aviso de que no hay conexión con el sistema

#### Scenario: El sistema se recupera
- **WHEN** el sistema vuelve a responder
- **THEN** la pantalla se actualiza sola y el aviso desaparece

#### Scenario: La sesión terminó
- **WHEN** una actualización recibe una respuesta 401
- **THEN** no se muestra el aviso de conexión ni se envían más consultas desde esa pantalla
