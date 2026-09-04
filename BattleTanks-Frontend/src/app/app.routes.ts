import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./waiting-room/waiting-room').then((m) => m.WaitingRoom),
  },
  {
    path: 'profile',
    loadComponent: () => import('./profile/profile').then((m) => m.Profile),
  },
  {
    path: 'ranking',
    loadComponent: () => import('./ranking/ranking').then((m) => m.Ranking),
  },
];
