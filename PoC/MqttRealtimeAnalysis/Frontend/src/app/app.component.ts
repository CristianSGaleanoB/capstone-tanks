import { CommonModule } from "@angular/common";
import { HttpClient } from "@angular/common/http";
import { Component, OnDestroy, OnInit, inject } from "@angular/core";
import { FormsModule } from "@angular/forms";
import mqtt, { MqttClient } from "mqtt";

interface MessageEvent {
  eventType: string;
  sender: string;
  content: string;
  timestamp: string;
  source: string;
}

@Component({
  selector: "app-root",
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <main class="shell">
      <header>
        <div>
          <p class="eyebrow">Task 6 · Proof of Concept</p>
          <h1>MQTT Realtime Analysis</h1>
          <p class="subtitle">
            Eventos de tanques en tiempo real con Mosquitto y Angular.
          </p>
        </div>
        <span class="status" [class.connected]="connected">{{
          connected ? "Conectado" : "Desconectado"
        }}</span>
      </header>
      <section class="grid">
        <article class="card form-card">
          <h2>Publicar evento</h2>
          <p class="muted">
            El formulario usa <code>POST /api/messages</code>; el backend
            publica en MQTT.
          </p>
          <form (ngSubmit)="publish()">
            <label
              >Tipo de evento<input
                name="eventType"
                [(ngModel)]="form.eventType"
                placeholder="player.joined"
                required /></label
            ><label
              >Remitente<input
                name="sender"
                [(ngModel)]="form.sender"
                placeholder="alice"
                required /></label
            ><label
              >Contenido<textarea
                name="content"
                [(ngModel)]="form.content"
                placeholder="Alice joined room 42."
                required
              ></textarea></label
            ><button [disabled]="submitting">
              {{ submitting ? "Publicando…" : "Publicar evento" }}
            </button>
          </form>
          <p class="feedback" *ngIf="feedback">{{ feedback }}</p>
        </article>
        <article class="card">
          <div class="card-heading">
            <div>
              <h2>Historial de sesión</h2>
              <p class="muted">
                {{ events.length }} eventos recibidos por WebSocket
              </p>
            </div>
            <button
              class="secondary"
              (click)="events = []"
              [disabled]="events.length === 0"
            >
              Limpiar
            </button>
          </div>
          <div class="events" *ngIf="events.length; else empty">
            <div class="event" *ngFor="let event of events">
              <div class="event-top">
                <strong>{{ event.eventType }}</strong
                ><time>{{ event.timestamp | date: "mediumTime" }}</time>
              </div>
              <p>{{ event.content }}</p>
              <small>{{ event.sender }} · {{ event.source }}</small>
            </div>
          </div>
          <ng-template #empty
            ><div class="empty">Esperando eventos MQTT…</div></ng-template
          >
        </article>
      </section>
    </main>
  `,
})
export class AppComponent implements OnInit, OnDestroy {
  private readonly http = inject(HttpClient);
  private client?: MqttClient;
  readonly apiUrl = "http://localhost:5070";
  readonly mqttUrl = "ws://localhost:9001";
  connected = false;
  submitting = false;
  feedback = "";
  events: MessageEvent[] = [];
  form = {
    eventType: "player.joined",
    sender: "demo-user",
    content: "A player joined the room.",
  };

  ngOnInit(): void {
    this.client = mqtt.connect(this.mqttUrl, {
      clientId: `angular-${Math.random().toString(16).slice(2)}`,
      reconnectPeriod: 3000,
    });
    this.client.on("connect", () => {
      this.connected = true;
      this.client?.subscribe("tanks/events");
    });
    this.client.on("reconnect", () => (this.connected = false));
    this.client.on("close", () => (this.connected = false));
    this.client.on("message", (_topic, payload) => {
      try {
        const message = new TextDecoder().decode(payload);
        this.events = [
          JSON.parse(message) as MessageEvent,
          ...this.events,
        ].slice(0, 50);
      } catch {
        this.feedback = "Se recibió un payload MQTT no válido.";
      }
    });
  }

  publish(): void {
    this.submitting = true;
    this.feedback = "";
    this.http
      .post<MessageEvent>(`${this.apiUrl}/api/messages`, this.form)
      .subscribe({
        next: () => {
          this.feedback = "Evento publicado correctamente.";
          this.submitting = false;
        },
        error: () => {
          this.feedback = "No se pudo publicar. Verificá backend y broker.";
          this.submitting = false;
        },
      });
  }

  ngOnDestroy(): void {
    this.client?.end();
  }
}
