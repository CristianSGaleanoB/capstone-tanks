import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_URL } from './config';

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

  listRooms(): Observable<Room[]> {
    return this.http.get<Room[]>(`${API_URL}/room`);
  }

  createRoom(mapName: string): Observable<Room> {
    return this.http.post<Room>(`${API_URL}/room`, { mapName });
  }

  joinRoom(roomId: number): Observable<Room> {
    return this.http.put<Room>(`${API_URL}/room/${roomId}/join`, {});
  }

  leaveRoom(roomId: number): Observable<void> {
    return this.http.post<void>(`${API_URL}/room/${roomId}/leave`, {});
  }
}
