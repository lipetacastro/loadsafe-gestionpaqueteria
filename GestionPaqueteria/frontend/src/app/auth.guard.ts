import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

/**
 * Guard de autenticación (funcional, estilo Angular 17+)
 * Protege las rutas privadas: si no hay sesión activa redirige al login.
 */
export const authGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (authService.estaAutenticado()) {
    return true;
  }

  // Si no está autenticado redirige al login
  router.navigate(['/login']);
  return false;
};
