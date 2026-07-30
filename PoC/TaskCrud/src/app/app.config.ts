import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideStore } from '@ngrx/store';
import { provideEffects } from '@ngrx/effects';
import { TODO_FEATURE_KEY, todosReducer } from './store/todos.reducer';
import { TodosEffects } from './store/todos.effects';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideStore( { [TODO_FEATURE_KEY]: todosReducer } ),
    provideEffects([TodosEffects]),
  ]
};
