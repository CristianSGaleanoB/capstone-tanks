import { Component } from '@angular/core';
import { AuthService } from '../auth/auth.service';
import { Router } from '@angular/router';

@Component({
  selector: 'app-dashboard',
  imports: [],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class Dashboard {
  constructor(
    public authService: AuthService,
    private router: Router
  ) {}

  readonly matches = [
    { team1: 'Colombia', team2: 'Argentina', score1: 2, score2: 1 },
    { team1: 'Colombia', team2: 'Brasil', score1: 1, score2: 1 },
    { team1: 'Colombia', team2: 'Uruguay', score1: 3, score2: 0 },
    { team1: 'Colombia', team2: 'Ecuador', score1: 0, score2: 0 },
  ];

  logout(): void {
    this.authService.logout();
    this.router.navigate(['/login']);
  }
}
