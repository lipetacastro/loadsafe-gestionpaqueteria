import { ApplicationConfig } from '@angular/core';
import { provideRouter } from '@angular/router';
import { routes } from './app.routes';

/**
 * Configuracion principal de la aplicación Angular.
 * Registramos el router con las rutas definidas en app.routes.ts
 */

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes)
  ]
};
