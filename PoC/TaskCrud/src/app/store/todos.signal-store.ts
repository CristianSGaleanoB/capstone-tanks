import { patchState, signalStore, withComputed, withHooks, withMethods, withState } from '@ngrx/signals';
import { Todo } from '../models/todo.models';
import { computed, inject } from '@angular/core';
import { TodosService } from '../services/todos.service';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { pipe, switchMap } from 'rxjs';
import { tapResponse } from '@ngrx/operators';

interface TodoSignalState {
    todos: Todo[];
    loading: boolean;
    error: string | null;
}

const initialState: TodoSignalState = {
    todos: [],
    loading: false,
    error: null
}

export const TodoSignalStore = signalStore(
    { providedIn: 'root' },
    withState(initialState),
    withComputed((store) => ({
        totalTodos: computed(() => store.todos().length),
        todosDone: computed(() => store.todos().filter(t => t.done)),
        todosActive: computed(() => store.todos().filter(t => !t.done)),
        todosCounts: computed(() => {
            const completed = store.todos().filter(t => t.done).length;
            return { 
                total: store.todos().length,
                completed, 
                active: store.todos().length - completed};
        }),
    })),
    withMethods((store) => {
        const service = inject(TodosService);
        return {
            loadTodos: rxMethod<void>(
                pipe(
                switchMap(() => {
                    patchState(store, { loading: true, error: null });
                    return service.getTodos().pipe(
                    tapResponse({
                        next: (todos) => patchState(store, { todos, loading: false }),
                        error: (err: { message: string }) => patchState(store, { error: err.message, loading: false }),
                    })
                    );
                })
                )
            ),

            addTodo: rxMethod<string>(
                pipe(
                switchMap((title) =>
                    service.add(title).pipe(
                    tapResponse({
                        next: (todo) => patchState(store, { todos: [...store.todos(), todo] }),
                        error: (err: { message: string }) => patchState(store, { error: err.message }),
                    })
                    )
                )
                )
            ),

            toggleTodo: rxMethod<string>(
                pipe(
                switchMap((id) =>
                    service.toggle(id).pipe(
                    tapResponse({
                        next: ({ id, changes }) => patchState(store, {
                        todos: store.todos().map(t => t.id === id ? { ...t, ...changes } : t)
                        }),
                        error: (err: { message: string }) => patchState(store, { error: err.message }),
                    })
                    )
                )
                )
            ),

            deleteTodo: rxMethod<string>(
                pipe(
                switchMap((id) =>
                    service.delete(id).pipe(
                    tapResponse({
                        next: () => patchState(store, {
                        todos: store.todos().filter(t => t.id !== id)
                        }),
                        error: (err: { message: string }) => patchState(store, { error: err.message }),
                    })
                    )
                )
                )
            ),
        };
  }),

  withHooks({
    onInit(store) {
      store.loadTodos();  
    },
  })
);