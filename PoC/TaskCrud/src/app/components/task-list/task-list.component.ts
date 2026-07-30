import { Component, inject, OnInit } from '@angular/core';
import { Store } from '@ngrx/store';         
import { addTodo, deleteTodo, loadTodos, toggleTodo } from '../../store/todos.actions';
import { 
  selectTodosAll, 
  selectTodosLoading, 
  selectTodosError, 
  selectCounts 
} from '../../store/todos.selectors';
import { AsyncPipe } from '@angular/common';       


@Component({
  selector: 'app-task-list',
  standalone: true,
  imports: [ AsyncPipe ],  
  templateUrl: './task-list.component.html',
  styleUrl: './task-list.component.scss'
})
export class TaskListComponent implements OnInit {

  private store = inject( Store ); 

  todos$ = this.store.select(selectTodosAll);
  loading$ = this.store.select(selectTodosLoading);
  error$ = this.store.select(selectTodosError);
  counts$ = this.store.select(selectCounts);

  toggleTodo(id: string){
    this.store.dispatch(toggleTodo({ id }));
  }
  deleteTodo(id: string) {
   this.store.dispatch(deleteTodo({ id }));
  }
  addTodo(title: string):void {
     this.store.dispatch(addTodo({ title }));

  }

  ngOnInit(): void {
    this.store.dispatch(loadTodos()); 
  }
}