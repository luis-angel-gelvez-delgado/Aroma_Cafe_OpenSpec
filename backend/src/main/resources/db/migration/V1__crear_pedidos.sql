-- El dinero se guarda en pesos enteros y las horas en UTC.

CREATE TABLE pedido (
    id             BIGINT       NOT NULL AUTO_INCREMENT,
    -- Fecha en Colombia, de la que depende el número
    fecha          DATE         NOT NULL,
    numero         INT          NOT NULL,
    cliente        VARCHAR(100) NOT NULL,
    modalidad      VARCHAR(30)  NOT NULL,
    estado         VARCHAR(30)  NOT NULL,
    total          BIGINT       NOT NULL,
    registrado_en  DATETIME(6)  NOT NULL,
    -- Los datos del pago están todos o ninguno
    valor_recibido BIGINT       NULL,
    cambio         BIGINT       NULL,
    pagado_en      DATETIME(6)  NULL,
    version        BIGINT       NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_pedido_fecha_numero (fecha, numero),
    KEY ix_pedido_estado (estado)
);

-- Sin UNIQUE (pedido_id, posicion): al editar, Hibernate inserta las líneas nuevas antes de borrar las anteriores.
CREATE TABLE linea_pedido (
    id              BIGINT       NOT NULL AUTO_INCREMENT,
    pedido_id       BIGINT       NOT NULL,
    posicion        INT          NOT NULL,
    producto_id     INT          NOT NULL,
    nombre_producto VARCHAR(100) NOT NULL,
    -- Nulo en panadería
    tamano          VARCHAR(30)  NULL,
    cantidad        INT          NOT NULL,
    precio_unitario BIGINT       NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_linea_pedido_pedido FOREIGN KEY (pedido_id) REFERENCES pedido (id)
);

CREATE TABLE linea_pedido_adicional (
    linea_id  BIGINT      NOT NULL,
    adicional VARCHAR(30) NOT NULL,
    PRIMARY KEY (linea_id, adicional),
    CONSTRAINT fk_linea_pedido_adicional_linea FOREIGN KEY (linea_id) REFERENCES linea_pedido (id)
);

-- Último número de pedido asignado en cada fecha
CREATE TABLE contador_diario (
    fecha         DATE NOT NULL,
    ultimo_numero INT  NOT NULL,
    PRIMARY KEY (fecha)
);
