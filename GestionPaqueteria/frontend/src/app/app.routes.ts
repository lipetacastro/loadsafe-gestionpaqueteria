import { Routes } from '@angular/router';
import { authGuard } from './auth.guard';

/**
 * Definicion de rutas de la aplicación.
 * Las rutas protegidas usan el authGuard para requerir autenticación.
 */

export const routes: Routes = [
  // Redirige la raiz al login
  { path: '', redirectTo: 'login', pathMatch: 'full' },

  // Pantalla de inicio de sesion (pública)
  {
    path: 'login',
    loadComponent: () => import('./login/login.component').then(m => m.LoginComponent)
  },

  // Modulo principal de cargas (requiere autenticación)
  {
    path: 'cargas',
    loadComponent: () => import('./cargas/cargas.component').then(m => m.CargasComponent),
    canActivate: [authGuard]
  },

  // Planner 3D interactivo (requiere autenticacion)
  {
    path: 'planner',
    loadComponent: () => import('./planner/planner.component').then(m => m.PlannerComponent),
    canActivate: [authGuard]
  },

  // Pagina didactica de integración con backend (publica para demo)
  {
    path: 'explicacion',
    loadComponent: () => import('./explicacion/explicacion.component').then(m => m.ExplicacionComponent)
  },

  // Ruta comodin: cualquier URL no reconocida va al login
  { path: '**', redirectTo: 'login' }
];
