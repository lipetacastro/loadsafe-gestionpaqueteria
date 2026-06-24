import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../auth.service';

/**
 * Componente de Login.
 * Presenta la pantalla de inicio de sesión con validacion basica de formulario.
 * Usa signals de Angular 17 para el estado reactivo del componente. */
@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.scss']
})
export class LoginComponent {

  // Datos del formulario
  usuario = '';
  contrasena = '';

  // Estado reactivo mediante signals
  cargando = signal(false);
  errorMensaje = signal('');
  mostrarContrasena = signal(false);

  constructor(
    private authService: AuthService,
    private router: Router
  ) {
    // Si ya esta autenticado, redirigimos directamente al modulo de cargas
    if (this.authService.estaAutenticado()) {
      this.router.navigate(['/cargas']);
    }
  }

  /** Alterna la visibilidad de la contraseña */
  toggleContrasena(): void {
    this.mostrarContrasena.update(v => !v);
  }

  /** Maneja el envío del formulario de login */
  onSubmit(): void {
    // Validación básica de campos vacíos
    if (!this.usuario.trim() || !this.contrasena.trim()) {
      this.errorMensaje.set('Por favor, introduce usuario y contraseña.');
      return;
    }

    this.cargando.set(true);
    this.errorMensaje.set('');

    // Simulamos un pequeño retardo como si fuera una llamada al servidor
    setTimeout(() => {
      const exito = this.authService.login(this.usuario.trim(), this.contrasena);

      if (exito) {
        // Login correcto: navegamos al modulo principal
        this.router.navigate(['/cargas']);
      } else {
        // Credenciales incorrectas
        this.errorMensaje.set('Usuario o contraseña incorrectos. Inténtalo de nuevo.');
        this.cargando.set(false);
      }
    }, 600);
  }
}
