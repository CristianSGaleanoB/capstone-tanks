import { Component } from '@angular/core';
import { TaskListComponent } from './components/task-list/task-list.component';
import { TaskListSignalsComponent } from './components/task-list-signals/task-list-signals.component';

@Component({
  selector: 'app-root',
  imports: [TaskListComponent, TaskListSignalsComponent],
  templateUrl: './app.html',
  styleUrl: './app.scss'
})
export class App {}
