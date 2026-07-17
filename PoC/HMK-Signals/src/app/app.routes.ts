import { Routes } from '@angular/router';
import { Login } from './login/login';

export const routes: Routes = [
  { path: 'login', component: Login },
  {
    path: 'dashboard',
    loadComponent: () => import('./dashboard/dashboard').then(m => m.Dashboard),
  },
  {
    path: 'settings',
    loadComponent: () => import('./settings/settings').then(m => m.Settings),
  },
  { path: '**', redirectTo: 'login' },
];
