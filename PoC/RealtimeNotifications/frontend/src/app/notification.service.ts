import { Injectable } from '@angular/core';
import { io, Socket } from 'socket.io-client';
import { Observable } from 'rxjs';
export interface NotificationMessage { id: string; message: string; createdAt: string; }
@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly socket: Socket = io('http://localhost:3000', {
    transports: ['websocket'],
  });
  notifications(): Observable<NotificationMessage> { return new Observable((subscriber) => { const listener = (notification: NotificationMessage) => subscriber.next(notification); this.socket.on('notification', listener); return () => this.socket.off('notification', listener); }); }
  async send(message: string): Promise<void> { const response = await fetch('http://localhost:3000/notify', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message }) }); if (!response.ok) throw new Error('The backend rejected the notification.'); }
}
