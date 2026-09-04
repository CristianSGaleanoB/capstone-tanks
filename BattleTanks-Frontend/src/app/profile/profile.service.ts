import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_URL } from '../config';

export interface PlayerProfile {
  username: string;
  email: string;
  gamesPlayed: number;
  wins: number;
  totalScore: number;
}

@Injectable({ providedIn: 'root' })
export class ProfileService {
  private readonly http = inject(HttpClient);

  getMe(): Observable<PlayerProfile> {
    return this.http.get<PlayerProfile>(`${API_URL}/players/me`);
  }
}
