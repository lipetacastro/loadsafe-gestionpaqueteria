import { Injectable } from '@angular/core';
import { Router } from '@angular/router';

/**
 * Servicio de autenticación
 * Gestiona el inicio y cierre de sesión, y comprueba si el usuario está autenticado.
 * En un proyecto real esto conectaría con un backend mediante HTTP.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {

  // Clave que usamos en sessionStorage para guardar el estado de sesión
  private readonly CLAVE_SESION = 'tfg_usuario_autenticado';

  constructor(private router: Router) {}

  /**
   * Simula la autenticación contra un backend.
   * Devuelve true si las credenciales son correctas.
   */
  login(usuario: string, contrasena: string): boolean {
    // Credenciales de prueba para el TFG (en producción vendría del servidor)
    const usuariosValidos = [
      { usuario: 'admin', contrasena: 'admin123' },
      { usuario: 'operario', contrasena: '1234' },
      { usuario: 'demo', contrasena: 'demo' }
    ];

    const encontrado = usuariosValidos.find(
      u => u.usuario === usuario && u.contrasena === contrasena
    );

    if (encontrado) {
      // Guardamos el nombre de usuario en sessionStorage
      sessionStorage.setItem(this.CLAVE_SESION, usuario);
      return true;
    }
    return false;
  }

  /** Cierra la sesión y redirige al login */
  logout(): void {
    sessionStorage.removeItem(this.CLAVE_SESION);
    this.router.navigate(['/login']);
  }

  /** Comprueba si hay una sesión activa */
  estaAutenticado(): boolean {
    return !!sessionStorage.getItem(this.CLAVE_SESION);
  }

  /** Devuelve el nombre del usuario logueado */
  getNombreUsuario(): string {
    return sessionStorage.getItem(this.CLAVE_SESION) ?? '';
  }
}
