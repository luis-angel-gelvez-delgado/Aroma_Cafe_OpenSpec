import { TestBed } from '@angular/core/testing';
import { App } from './app';

describe('App', () => {
  it('muestra la página de la ruta activa', () => {
    const fixture = TestBed.createComponent(App);
    const elemento = fixture.nativeElement as HTMLElement;
    expect(elemento.querySelector('router-outlet')).not.toBeNull();
  });
});
