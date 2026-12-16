package com.cafearoma.dominio;

import static com.cafearoma.dominio.Categoria.BEBIDA_CALIENTE;
import static com.cafearoma.dominio.Categoria.BEBIDA_FRIA;
import static com.cafearoma.dominio.Categoria.PANADERIA;

import java.util.List;
import java.util.Optional;

public record Catalogo(List<Producto> productos) {

    public Catalogo {
        productos = List.copyOf(productos);
    }

    /** Los identificadores son parte del contrato de la API: no se cambian ni se reutilizan. */
    public static Catalogo vigente() {
        return new Catalogo(List.of(
                new Producto(1, "Espresso", BEBIDA_CALIENTE, 4000),
                new Producto(2, "Americano", BEBIDA_CALIENTE, 4500),
                new Producto(3, "Capuchino", BEBIDA_CALIENTE, 6500),
                new Producto(4, "Latte", BEBIDA_CALIENTE, 7000),
                new Producto(5, "Chocolate Caliente", BEBIDA_CALIENTE, 6000),
                new Producto(6, "Frappé de Café", BEBIDA_FRIA, 10000),
                new Producto(7, "Té Helado", BEBIDA_FRIA, 7000),
                new Producto(8, "Croissant", PANADERIA, 5000),
                new Producto(9, "Muffin de Arándanos", PANADERIA, 5500),
                new Producto(10, "Sándwich de Jamón y Queso", PANADERIA, 9500)));
    }

    public Optional<Producto> buscar(int id) {
        return productos.stream().filter(producto -> producto.id() == id).findFirst();
    }
}
