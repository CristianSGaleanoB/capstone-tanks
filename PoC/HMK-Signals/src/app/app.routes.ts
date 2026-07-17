import { Routes } from '@angular/router';
import { Login } from './login/login';
import { authGuard } from './auth.guard';

export const routes: Routes = [
  { path: 'login', component: Login },
  {
    path: 'dashboard',
    canActivate: [authGuard],
    loadComponent: () => import('./dashboard/dashboard').then(m => m.Dashboard),
  },
  {
    path: 'settings',
    canActivate: [authGuard],
    loadComponent: () => import('./settings/settings').then(m => m.Settings),
  },
  {
    path: 'players',
    canActivate: [authGuard],
    loadComponent: () => import('./players/players').then(m => m.Players),
  },
  { path: '**', redirectTo: 'login' },
];
