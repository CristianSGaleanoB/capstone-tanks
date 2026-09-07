import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_URL } from '../config';

export interface RankingEntry {
  playerId: number;
  playerName: string;
  wins: number;
  points: number;
  rank: number;
}

@Injectable({ providedIn: 'root' })
export class RankingService {
  private readonly http = inject(HttpClient);

  getTop(top = 10): Observable<RankingEntry[]> {
    return this.http.get<RankingEntry[]>(`${API_URL}/ranking?top=${top}`);
  }
}
