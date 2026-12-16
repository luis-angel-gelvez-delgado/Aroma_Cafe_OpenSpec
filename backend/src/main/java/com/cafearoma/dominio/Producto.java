package com.cafearoma.dominio;

public record Producto(int id, String nombre, Categoria categoria, long precioBase) {
}
