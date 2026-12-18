import { TestBed } from '@angular/core/testing';
import { DetalleDelPedido } from './detalle-del-pedido';
import { CROISSANT, LATTE, crearPedido } from './pruebas';

describe('DetalleDelPedido', () => {
  const lineas = (conPrecios?: boolean) => {
    const fixture = TestBed.createComponent(DetalleDelPedido);
    fixture.componentRef.setInput('pedido', crearPedido(1, { lineas: [LATTE, CROISSANT] }));
    if (conPrecios !== undefined) {
      fixture.componentRef.setInput('conPrecios', conPrecios);
    }
    fixture.detectChanges();
    const elemento: HTMLElement = fixture.nativeElement;
    return [...elemento.querySelectorAll('li')].map((li) =>
      li.textContent!.replace(/\s+/g, ' ').trim(),
    );
  };

  it('no muestra precios si no se piden', () => {
    expect(lineas()).toEqual(['2 × Latte Grande, Shot extra', '1 × Croissant']);
  });

  it('muestra el precio unitario y el subtotal de cada línea', () => {
    const [latte, croissant] = lineas(true);
    expect(latte).toContain('2 × Latte Grande, Shot extra');
    expect(latte).toMatch(/Precio: \$12\.000 ?Subtotal: \$24\.000/);
    expect(croissant).toMatch(/Precio: \$5\.000 ?Subtotal: \$5\.000/);
  });
});
