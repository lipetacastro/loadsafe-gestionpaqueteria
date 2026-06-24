import { Injectable, signal } from '@angular/core';

/**
 * Servicio compartido entre CargasComponent y PlannerComponent.
 * Almacena los paquetes y las dimensiones del camion para que
 * el planner pueda leerlos y visualizarlos en 3D. */

export interface Paquete {
  id: number;
  nombre: string;
  tipo: 'caja' | 'cilindro';
  material: string;
  longitud?: number;
  anchura?: number;
  altura?: number;
  diametro?: number;
  alturaCil?: number;
  peso: number;
  color: string;
  enCamion: boolean;
  posX?: number;
  posY?: number;
  posZ?: number;
}

@Injectable({ providedIn: 'root' })
export class CargaService {
  // Dimensiones del camión (signals reactivos)
  largo  = signal(12);
  ancho  = signal(2.4);
  alto   = signal(2.5);

  // Lista completa de paquetes
  paquetes = signal<Paquete[]>([]);
}
