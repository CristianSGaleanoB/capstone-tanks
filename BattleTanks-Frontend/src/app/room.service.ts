import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_URL } from './config';
import { AuthService } from './auth.service';

export interface Room {
  id: number;
  mapName: string;
  status: string;
  playerCount: number;
  maxPlayers: number;
}

@Injectable({ providedIn: 'root' })
export class RoomService {
  private readonly http = inject(HttpClient);
  private readonly authService = inject(AuthService);

  listRooms(): Observable<Room[]> {
    return this.http.get<Room[]>(`${API_URL}/room`);
  }

  createRoom(mapName: string): Observable<Room> {
    return this.http.post<Room>(`${API_URL}/room`, { mapName }, { headers: this.authHeaders() });
  }

  joinRoom(roomId: number): Observable<Room> {
    return this.http.put<Room>(`${API_URL}/room/${roomId}/join`, {}, { headers: this.authHeaders() });
  }

  private authHeaders(): HttpHeaders {
    return new HttpHeaders({ Authorization: `Bearer ${this.authService.getToken()}` });
  }
}
