import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    title: 'FarmaStock · Catálogo',
    loadComponent: () => import('./productos/lista/productos-lista').then((m) => m.ProductosLista),
  },
  { path: '**', redirectTo: '' },
];
