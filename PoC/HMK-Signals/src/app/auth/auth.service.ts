import { computed, Injectable, signal } from '@angular/core';

const INITIAL_AUTH_STATE = { id: 0, rol: 'user', authenticated: false };

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  
  readonly auth = signal(INITIAL_AUTH_STATE);

  public isAdmin = computed(() =>{
    return this.auth().rol ==  'admin';
  });

  login(rol: string): void {
    this.auth.set({
      id: 1,
      rol: rol,
      authenticated: true
    });
  }

  logout(): void {
    this.auth.set(INITIAL_AUTH_STATE);
  }

}
