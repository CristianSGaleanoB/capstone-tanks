import { DatePipe } from '@angular/common';
import { Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { NotificationMessage, NotificationService } from './notification.service';
@Component({ selector: 'app-root', standalone: true, imports: [DatePipe, FormsModule], templateUrl: './app.component.html', styleUrl: './app.component.css' })
export class AppComponent {
  private readonly service = inject(NotificationService); private readonly destroyRef = inject(DestroyRef);
  message = ''; error = ''; notifications: NotificationMessage[] = [];
  constructor() { this.service.notifications().pipe(takeUntilDestroyed(this.destroyRef)).subscribe((notification) => this.notifications = [notification, ...this.notifications]); }
  async submit(): Promise<void> { this.error = ''; try { await this.service.send(this.message); this.message = ''; } catch (error: unknown) { this.error = error instanceof Error ? error.message : 'Unable to send notification.'; } }
}
