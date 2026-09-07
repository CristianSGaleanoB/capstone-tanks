import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  provideKeycloak,
  includeBearerTokenInterceptor,
  INCLUDE_BEARER_TOKEN_INTERCEPTOR_CONFIG,
  IncludeBearerTokenCondition,
} from 'keycloak-angular';

import { routes } from './app.routes';

const apiUrlCondition: IncludeBearerTokenCondition = {
  urlPattern: /^http:\/\/localhost:5157\/api\/.*$/i,
};

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    provideHttpClient(withInterceptors([includeBearerTokenInterceptor])),
    {
      provide: INCLUDE_BEARER_TOKEN_INTERCEPTOR_CONFIG,
      useValue: [apiUrlCondition],
    },
    provideKeycloak({
      config: {
        url: 'http://localhost:8080',
        realm: 'battle-tanks',
        clientId: 'battle-tanks-frontend',
      },
      initOptions: {
        checkLoginIframe: false,
      },
    }),
  ],
};
