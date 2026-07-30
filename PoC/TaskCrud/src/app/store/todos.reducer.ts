import { createReducer, on } from "@ngrx/store";
import {
  addTodoSuccess,
  deleteTodoSuccess,
  loadTodos,
  loadTodosError,
  loadTodosSuccess,
  toggleTodoSuccess,
} from './todos.actions';
import { Todo } from "../models/todo.models";
import {
  createEntityAdapter,
  EntityState,
  Update,
} from '@ngrx/entity';

export const TODO_FEATURE_KEY = 'todos';

export interface TodosState extends EntityState<Todo>{
    loading: boolean;
    error: string | null;
}

export const adapter = createEntityAdapter<Todo>({
    selectId: (t) => t.id,
    sortComparer: (a, b) => b.date.localeCompare(a.date),
});

export const initialState: TodosState = adapter.getInitialState({
    loading: false,
    error: null,
});

export const todosReducer = createReducer(
    initialState,
    on(loadTodos, (state) => ({
        ...state, 
        loading: true, 
        error: null
    })),
    on(loadTodosSuccess, (state, {todos}) => 
        adapter.setAll(todos, {...state, loading: false})
    ),
    on(addTodoSuccess, (state, {todo}) => adapter.addOne(todo, state)),
    on(toggleTodoSuccess, (state, {id, changes}) =>
        adapter.updateOne({id, changes} as Update<Todo>, state)
    ),
    on(deleteTodoSuccess, (state, {id}) =>
        adapter.removeOne(id, state)
    )
);
export const { selectAll, selectEntities, selectIds, selectTotal } = adapter.getSelectors();