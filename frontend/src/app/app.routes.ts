import { Routes } from '@angular/router';
import { PaginaEstado } from './estado/pagina-estado';

export const routes: Routes = [
  { path: 'estado', component: PaginaEstado, title: 'Estado del sistema | Café Aroma' },
  // Provisional, hasta que pantallas-caja-cocina defina la entrada
  { path: '', pathMatch: 'full', redirectTo: 'estado' },
];
