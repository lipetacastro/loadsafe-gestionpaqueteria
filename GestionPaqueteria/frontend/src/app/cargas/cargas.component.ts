import { Component, signal, computed, OnInit, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { AuthService } from '../auth.service';
import { CargaService, Paquete } from '../carga.service';

interface PosicionCarga { x: number; y: number; z: number; }

@Component({
  selector: 'app-cargas',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './cargas.component.html',
  styleUrls: ['./cargas.component.scss']
})
export class CargasComponent implements OnInit {

  // Dimensiones del camion — delegamos al servicio compartido
  get camionLongitud() { return this.cargaService.largo; }
  get camionAnchura()  { return this.cargaService.ancho; }
  get camionAltura()   { return this.cargaService.alto;  }

  // Formulario
  mostrarFormulario  = signal(false);
  tipoPaquete: 'caja' | 'cilindro' = 'caja';
  nuevoPaquete = this.getPaqueteVacio();

  // Lista y seleccion — también delegamos al servicio
  get paquetes() { return this.cargaService.paquetes; }
  filtroBusqueda      = '';
  paqueteSeleccionado = signal<Paquete | null>(null);

  private contadorId = 1;
  private indicColor = 0;
  private colores = [
    '#1565C0','#2E7D32','#C62828','#F57F17',
    '#6A1B9A','#00838F','#AD1457','#558B2F',
    '#0277BD','#4527A0','#BF360C','#00695C'
  ];

  constructor(
    private authService: AuthService,
    private router: Router,
    private cargaService: CargaService
  ) {}

  ngOnInit(): void {
    // Solo cargamos ejemplos si la lista está vacia (primera vez)
    if (this.paquetes().length === 0) {
      this.cargarEjemplos();
    } else {
      // Ajustamos el contador de IDs para no colisionar
      const maxId = Math.max(...this.paquetes().map(p => p.id), 0);
      this.contadorId = maxId + 1;
    }
  }

  // Computed 

  volumenCamion = computed(() =>
    this.camionLongitud() * this.camionAnchura() * this.camionAltura()
  );

  volumenUsado = computed(() =>
    this.paquetes().filter(p => p.enCamion).reduce((t, p) => {
      if (p.tipo === 'caja')
        return t + ((p.longitud ?? 0) * (p.anchura ?? 0) * (p.altura ?? 0));
      const r = (p.diametro ?? 0) / 2;
      return t + (Math.PI * r * r * (p.alturaCil ?? 0));
    }, 0)
  );

  porcentajeOcupacion = computed(() => {
    const v = this.volumenCamion();
    return v > 0 ? Math.min(100, (this.volumenUsado() / v) * 100) : 0;
  });

  get paquetesEnCamion(): number {
    return this.paquetes().filter(p => p.enCamion).length;
  }

  get paquetesFiltrados(): Paquete[] {
    const f = this.filtroBusqueda.toLowerCase();
    if (!f) return this.paquetes();
    return this.paquetes().filter(p =>
      p.nombre.toLowerCase().includes(f) || p.id.toString().includes(f)
    );
  }

  // Formulario

  getPaqueteVacio() {
    return {
      nombre: '', material: '',
      longitud:  undefined as number | undefined,
      anchura:   undefined as number | undefined,
      altura:    undefined as number | undefined,
      diametro:  undefined as number | undefined,
      alturaCil: undefined as number | undefined,
      peso:      undefined as number | undefined
    };
  }

  toggleFormulario(): void {
    this.mostrarFormulario.update(v => !v);
    this.nuevoPaquete = this.getPaqueteVacio();
    this.tipoPaquete  = 'caja';
  }

  seleccionarPaquete(p: Paquete): void {
    this.paqueteSeleccionado.set(
      this.paqueteSeleccionado()?.id === p.id ? null : p
    );
  }

  agregarPaquete(): void {
    if (!this.nuevoPaquete.nombre.trim()) return;
    const p = this.crearPaqueteDesdeFormulario();
    this.paquetes.update(lista => [...lista, p]);
    this.toggleFormulario();
  }

  duplicarPaquete(original: Paquete): void {
    const copia: Paquete = {
      ...original,
      id:      this.contadorId++,
      nombre:  `${original.nombre} (copia)`,
      color:   this.colores[this.indicColor++ % this.colores.length],
      enCamion: false,
      posX: undefined, posY: undefined, posZ: undefined
    };
    this.paquetes.update(lista => [...lista, copia]);
  }

  /** Crea N copias del paquete y las añade a la lista */
  duplicarNVeces(original: Paquete, n: number): void {
    const copias: Paquete[] = [];
    for (let i = 0; i < n; i++) {
      copias.push({
        ...original,
        id:      this.contadorId++,
        nombre:  original.nombre,
        color:   this.colores[this.indicColor++ % this.colores.length],
        enCamion: false,
        posX: undefined, posY: undefined, posZ: undefined
      });
    }
    this.paquetes.update(lista => [...lista, ...copias]);
  }

  private crearPaqueteDesdeFormulario(): Paquete {
    const color = this.colores[this.indicColor++ % this.colores.length];
    return {
      id:        this.contadorId++,
      nombre:    this.nuevoPaquete.nombre.trim(),
      tipo:      this.tipoPaquete,
      material:  this.nuevoPaquete.material || 'Sin especificar',
      longitud:  this.nuevoPaquete.longitud,
      anchura:   this.nuevoPaquete.anchura,
      altura:    this.nuevoPaquete.altura,
      diametro:  this.nuevoPaquete.diametro,
      alturaCil: this.nuevoPaquete.alturaCil,
      peso:      this.nuevoPaquete.peso ?? 0,
      color, enCamion: false
    };
  }

  // Colocacion automatica

  colocarTodoAutomatico(): void {
    const largo = this.camionLongitud();
    const ancho = this.camionAnchura();
    const alto  = this.camionAltura();

    const porColocar = [...this.paquetes()].sort((a, b) =>
      this.volumenPaquete(b) - this.volumenPaquete(a)
    );

    const colocados: { p: Paquete; x: number; y: number; z: number }[] = [];
    const resultado: Paquete[] = this.paquetes().map(p => ({ ...p, enCamion: false }));

    for (const paquete of porColocar) {
      const dim = this.getDimensiones(paquete);
      if (!dim) continue;
      if (dim.l > largo || dim.a > ancho || dim.h > alto) continue;

      const pos = this.buscarHueco(dim.l, dim.a, dim.h, largo, ancho, alto, colocados);
      if (pos) {
        colocados.push({ p: paquete, ...pos });
        const idx = resultado.findIndex(r => r.id === paquete.id);
        if (idx !== -1) {
          resultado[idx] = { ...resultado[idx], enCamion: true, posX: pos.x, posY: pos.y, posZ: pos.z };
        }
      }
    }

    this.paquetes.set(resultado);
    const sel = this.paqueteSeleccionado();
    if (sel) this.paqueteSeleccionado.set(resultado.find(p => p.id === sel.id) ?? null);
  }

  private buscarHueco(
    l: number, a: number, h: number,
    maxL: number, maxA: number, maxH: number,
    colocados: { p: Paquete; x: number; y: number; z: number }[]
  ): PosicionCarga | null {
    const cX = [0, ...colocados.map(c => c.x + (this.getDimensiones(c.p)?.l ?? 0))].sort((a,b)=>a-b);
    const cY = [0, ...colocados.map(c => c.y + (this.getDimensiones(c.p)?.h ?? 0))].sort((a,b)=>a-b);
    const cZ = [0, ...colocados.map(c => c.z + (this.getDimensiones(c.p)?.a ?? 0))].sort((a,b)=>a-b);

    for (const y of cY) for (const z of cZ) for (const x of cX) {
      if (x + l > maxL + 0.001) continue;
      if (z + a > maxA + 0.001) continue;
      if (y + h > maxH + 0.001) continue;
      if (!this.hayColision(x, y, z, l, h, a, colocados)) return { x, y, z };
    }
    return null;
  }

  private hayColision(
    x: number, y: number, z: number,
    l: number, h: number, a: number,
    colocados: { p: Paquete; x: number; y: number; z: number }[]
  ): boolean {
    for (const c of colocados) {
      const d = this.getDimensiones(c.p);
      if (!d) continue;
      const sepX = x >= c.x + d.l - 0.001 || c.x >= x + l - 0.001;
      const sepY = y >= c.y + d.h - 0.001 || c.y >= y + h - 0.001;
      const sepZ = z >= c.z + d.a - 0.001 || c.z >= z + a - 0.001;
      if (!sepX && !sepY && !sepZ) return true;
    }
    return false;
  }

  private getDimensiones(p: Paquete): { l: number; a: number; h: number } | null {
    if (p.tipo === 'caja') {
      if (!p.longitud || !p.anchura || !p.altura) return null;
      return { l: p.longitud, a: p.anchura, h: p.altura };
    } else {
      if (!p.diametro || !p.alturaCil) return null;
      return { l: p.diametro, a: p.diametro, h: p.alturaCil };
    }
  }

  private volumenPaquete(p: Paquete): number {
    const d = this.getDimensiones(p);
    return d ? d.l * d.a * d.h : 0;
  }

  // Acciones sobre paquetes

  aniadirAlCamion(paquete: Paquete): void {
    this.paquetes.update(lista => lista.map(p => p.id === paquete.id ? { ...p, enCamion: true } : p));
    this.paqueteSeleccionado.set(this.paquetes().find(p => p.id === paquete.id) ?? null);
  }

  quitarDelCamion(paquete: Paquete): void {
    this.paquetes.update(lista => lista.map(p => p.id === paquete.id ? { ...p, enCamion: false } : p));
    this.paqueteSeleccionado.set(this.paquetes().find(p => p.id === paquete.id) ?? null);
  }

  eliminarPaquete(id: number): void {
    this.paquetes.update(lista => lista.filter(p => p.id !== id));
    if (this.paqueteSeleccionado()?.id === id) this.paqueteSeleccionado.set(null);
  }

  quitarTodosDelCamion(): void {
    this.paquetes.update(lista =>
      lista.map(p => ({ ...p, enCamion: false, posX: undefined, posY: undefined, posZ: undefined }))
    );
  }

  anchoBarraCarga(): number {
    return Math.max(0, 388 * this.porcentajeOcupacion() / 100);
  }

  // Navegacion y auth 

  abrirPlanner(): void   { this.router.navigate(['/planner']); }
  cerrarSesion(): void   { this.authService.logout(); }
  get nombreUsuario(): string { return this.authService.getNombreUsuario(); }
  formatVol(v: number): string { return v.toFixed(2); }

  private cargarEjemplos(): void {
    this.paquetes.set([
      { id: this.contadorId++, nombre: 'Caja madera', tipo: 'caja', material: 'Madera',
        longitud: 1.2, anchura: 0.8, altura: 0.9, peso: 45, color: '#1565C0', enCamion: false },
      { id: this.contadorId++, nombre: 'Cilindro metal', tipo: 'cilindro', material: 'Acero',
        diametro: 0.6, alturaCil: 1.1, peso: 120, color: '#546E7A', enCamion: false }
    ]);
  }
}
