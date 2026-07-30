import { createAction, props } from '@ngrx/store';
import { Todo } from '../models/todo.models';


// Load
export const loadTodos = createAction('[Todos] Load To-Dos');
export const loadTodosSuccess = createAction(
    '[Todos] Load To-Dos Success',
    props<{todos: Todo[] }>()
);
export const loadTodosError = createAction(
    '[Todos] Load To-Dos error',
    props<{ error: string }>()
);

//Add 
export const addTodo = createAction(
    '[Todos] Add To-Do',
    props<{ title: string }>()
);
export const addTodoSuccess = createAction(
    '[Todos] Add To-Do Success',
    props<{ todo: Todo }>()
);
export const addTodoError = createAction(
    '[Todos] Load To-Do error',
    props<{ error: string }>()
);

//Toggle
export const toggleTodo = createAction(
    '[Todos] toggle To-Do',
    props<{ id: string }>()
);
export const toggleTodoSuccess = createAction(
    '[Todos] toggle To-Do Success',
    props<{ id: string; changes: Partial<Todo> }>()
);
export const toggleTodoError = createAction(
    '[Todos] toggle To-Do error',
    props<{ error: string }>()
);

//Delete
export const deleteTodo = createAction(
    '[Todos] Delete To-Do',
    props<{ id: string }>()
);
export const deleteTodoSuccess = createAction(
    '[Todos] Delete To-Do Success',
    props<{ id: string }>()
);
export const deleteTodoError = createAction(
    '[Todos] Delete To-Do error',
    props<{ error: string }>()
);

