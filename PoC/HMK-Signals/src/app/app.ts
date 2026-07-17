import { Component, effect } from '@angular/core';
import { RouterLink, RouterOutlet, Router } from '@angular/router';
import { AuthService } from './auth/auth.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  constructor(
    private authService: AuthService,
    private router: Router
  ) {
    effect(() => {
      if (this.authService.auth().authenticated) {
        this.router.navigate(['/dashboard']);
      }
    });
  }

  get isAuthenticated(): boolean {
    return this.authService.auth().authenticated;
  }
}
