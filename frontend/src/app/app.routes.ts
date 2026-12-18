import { Routes } from '@angular/router';
import { PaginaEstado } from './estado/pagina-estado';
import { soloPara, soloSinSesion } from './sesion/guardas';
import { PaginaLogin } from './sesion/pagina-login';

export const routes: Routes = [
  {
    path: 'caja',
    canActivate: [soloPara('CAJA')],
    loadComponent: () => import('./caja/pagina-caja').then((m) => m.PaginaCaja),
    title: 'Caja | Café Aroma',
  },
  {
    path: 'cocina',
    canActivate: [soloPara('COCINA')],
    loadComponent: () => import('./cocina/pagina-cocina').then((m) => m.PaginaCocina),
    title: 'Cocina | Café Aroma',
  },
  {
    path: 'historial',
    canActivate: [soloPara('CAJA', 'COCINA')],
    loadComponent: () => import('./historial/pagina-historial').then((m) => m.PaginaHistorial),
    title: 'Historial de pedidos | Café Aroma',
  },
  {
    path: 'login',
    canActivate: [soloSinSesion],
    // Sin carga diferida: hay que poder llegar aquí aunque el sistema no responda
    component: PaginaLogin,
    title: 'Iniciar sesión | Café Aroma',
  },
  { path: 'estado', component: PaginaEstado, title: 'Estado del sistema | Café Aroma' },
  // Con una sesión, /login lleva a la pantalla de la estación
  { path: '', pathMatch: 'full', redirectTo: 'login' },
];
