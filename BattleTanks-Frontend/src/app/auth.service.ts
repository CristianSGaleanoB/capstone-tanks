import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { API_URL } from './config';

export interface AuthResponse {
  playerId: number;
  token: string;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);

  register(username: string, password: string, email: string): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${API_URL}/auth/register`, { username, password, email })
      .pipe(tap((res) => this.storeSession(res)));
  }

  login(username: string, password: string): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${API_URL}/auth/login`, { username, password })
      .pipe(tap((res) => this.storeSession(res)));
  }

  getPlayerId(): number | null {
    const raw = localStorage.getItem('playerId');
    return raw ? Number(raw) : null;
  }

  getToken(): string | null {
    return localStorage.getItem('token');
  }

  private storeSession(res: AuthResponse): void {
    localStorage.setItem('token', res.token);
    localStorage.setItem('playerId', String(res.playerId));
  }
}
