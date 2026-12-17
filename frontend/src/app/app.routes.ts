import { Routes } from '@angular/router';
import { PaginaEstado } from './estado/pagina-estado';

export const routes: Routes = [
  {
    path: 'caja',
    loadComponent: () => import('./caja/pagina-caja').then((m) => m.PaginaCaja),
    title: 'Caja | Café Aroma',
  },
  {
    path: 'cocina',
    loadComponent: () => import('./cocina/pagina-cocina').then((m) => m.PaginaCocina),
    title: 'Cocina | Café Aroma',
  },
  { path: 'estado', component: PaginaEstado, title: 'Estado del sistema | Café Aroma' },
  // Hasta que el inicio de sesión dirija a cada estación a su pantalla
  { path: '', pathMatch: 'full', redirectTo: 'caja' },
];
