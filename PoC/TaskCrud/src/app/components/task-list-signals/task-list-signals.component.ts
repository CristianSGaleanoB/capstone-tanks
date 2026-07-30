import { Component, inject, OnInit } from '@angular/core';        
import { TodoSignalStore } from '../../store/todos.signal-store';

     
@Component({
  selector: 'app-task-list-signals',
  standalone: true,
  imports: [  ],  
  templateUrl: './task-list-signals.component.html',
})
export class TaskListSignalsComponent{

  readonly store = inject( TodoSignalStore ); 
  toggleTodo(id: string){
    this.store.toggleTodo(id);
  }
  deleteTodo(id: string) {
   this.store.deleteTodo(id);
  }
  addTodo(title: string):void {
     this.store.addTodo(title);

  }
}