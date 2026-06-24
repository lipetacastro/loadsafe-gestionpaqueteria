import {
  Component, OnDestroy, ElementRef, ViewChild, AfterViewInit
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { AuthService } from '../auth.service';
import { CargaService } from '../carga.service';
import * as THREE from 'three';

@Component({
  selector: 'app-planner',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './planner.component.html',
  styleUrls: ['./planner.component.scss']
})
export class PlannerComponent implements AfterViewInit, OnDestroy {

  @ViewChild('canvas3d', { static: true }) canvasRef!: ElementRef<HTMLCanvasElement>;

  mostrarRejilla = true;
  mostrarEjes    = false;
  mostrarHint    = true;

  // Dimensiones del camion desde el servicio compartido
  get largo() { return this.svc.largo(); }
  get ancho() { return this.svc.ancho(); }
  get alto()  { return this.svc.alto();  }
  set largo(v: number) { this.svc.largo.set(v); }
  set ancho(v: number) { this.svc.ancho.set(v); }
  set alto(v: number)  { this.svc.alto.set(v);  }

  private renderer!: THREE.WebGLRenderer;
  private scene!:    THREE.Scene;
  private camera!:   THREE.PerspectiveCamera;
  private animId    = 0;
  private grupoCamion = new THREE.Group();
  private grid!:    THREE.GridHelper;
  private axes!:    THREE.AxesHelper;

  private drag      = false;
  private lastMouse = { x: 0, y: 0 };
  private orb       = { theta: 0.55, phi: 1.05, r: 30 };

  constructor(private auth: AuthService, private svc: CargaService) {}

  ngAfterViewInit(): void {
    this.initRenderer();
    this.buildScene();
    this.rebuildTruck();
    this.startLoop();
    this.bindMouse();
    window.addEventListener('resize', this.onResize);
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.animId);
    window.removeEventListener('resize', this.onResize);
    this.renderer.dispose();
  }

  // ── Renderer ────────────────────────────────────────────

  private initRenderer(): void {
    const cv = this.canvasRef.nativeElement;
    const W  = cv.parentElement!.clientWidth;
    const H  = cv.parentElement!.clientHeight;

    this.renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true });
    this.renderer.setSize(W, H);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type    = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace  = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x607D8B);
    this.scene.fog         = new THREE.Fog(0x607D8B, 50, 100);

    this.camera = new THREE.PerspectiveCamera(45, W / H, 0.1, 200);
  }

  private buildScene(): void {
    this.scene.add(new THREE.AmbientLight(0xCCDDE8, 0.8));

    const sol = new THREE.DirectionalLight(0xFFFBF0, 1.1);
    sol.position.set(20, 28, 14);
    sol.castShadow = true;
    sol.shadow.mapSize.setScalar(2048);
    sol.shadow.camera.near   = 1;
    sol.shadow.camera.far    = 100;
    sol.shadow.camera.left   = -25;
    sol.shadow.camera.right  =  25;
    sol.shadow.camera.top    =  25;
    sol.shadow.camera.bottom = -25;
    sol.shadow.bias = -0.001;
    this.scene.add(sol);

    const fill = new THREE.DirectionalLight(0x88AABB, 0.35);
    fill.position.set(-12, 6, -10);
    this.scene.add(fill);

    // Suelo
    const suelo = new THREE.Mesh(
      new THREE.PlaneGeometry(100, 100),
      new THREE.MeshStandardMaterial({ color: 0x4E6070, roughness: 1 })
    );
    suelo.rotation.x = -Math.PI / 2;
    suelo.receiveShadow = true;
    this.scene.add(suelo);

    this.grid = new THREE.GridHelper(60, 60, 0x3A5060, 0x3A5060);
    this.grid.position.y = 0.01;
    this.scene.add(this.grid);

    this.axes = new THREE.AxesHelper(4);
    this.axes.visible = false;
    this.scene.add(this.axes);

    this.scene.add(this.grupoCamion);
  }

  // ── Camion ───────────────────────────────────────────────

  /**
   * Reconstruye el modelo 3D del camion desde cero.
   * Todo el modelo se centra con el trailer en X=0 y la cabina a su izquierda.
   * Las ruedas usan rotation.x = PI/2 para quedar verticales.
   */

  rebuildTruck(): void {
    // Limpieza recursiva para liberar memoria GPU correctamente
    this.grupoCamion.traverse(obj => {
      const m = obj as THREE.Mesh;
      m.geometry?.dispose();
      const mat = m.material;
      if (mat) (Array.isArray(mat) ? mat : [mat]).forEach(x => x.dispose());
    });
    this.grupoCamion.clear();

    const L    = this.largo;
    const AN   = this.ancho;
    const AL   = this.alto;
    const RUED = 0.5;
    const BASE = RUED * 2;
    const LCAB = 2.6;

    // Materiales
    const mChasis = new THREE.MeshStandardMaterial({ color: 0x263238, roughness: 0.6, metalness: 0.25 });
    const mCabina = new THREE.MeshStandardMaterial({ color: 0x1B3A52, roughness: 0.55, metalness: 0.2 });
    const mGoma   = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.95 });
    const mLlanta = new THREE.MeshStandardMaterial({ color: 0x999999, roughness: 0.4, metalness: 0.8 });
    const mVidrio = new THREE.MeshStandardMaterial({ color: 0xA8D4EA, transparent: true, opacity: 0.4, roughness: 0.05 });

    // Helper para añadir una caja al grupo
    const box = (w: number, h: number, d: number, mat: THREE.Material,
                 x: number, y: number, z: number): void => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      m.castShadow = m.receiveShadow = true;
      this.grupoCamion.add(m);
    };

    // Alturas de referencia
    const cajaY  = BASE + 0.22 + AL / 2;   // centro Y de la caja de carga
    const SUELO  = BASE + 0.22;             // Y del suelo de la caja

    // ── Caja de carga (trailer) 
    // Trailer centrado en X=0: ocupa de -L/2 a +L/2
    const cajaGeo = new THREE.BoxGeometry(L, AL, AN);

    // Interior muy tenue para que se vean las cargas dentro
    const mCajaInt = new THREE.MeshStandardMaterial({
      color: 0xD0E8F5, transparent: true, opacity: 0.07,
      side: THREE.BackSide, depthWrite: false
    });
    const cajaInt = new THREE.Mesh(cajaGeo, mCajaInt);
    cajaInt.position.set(0, cajaY, 0);
    this.grupoCamion.add(cajaInt);

    // Aristas azules bien definidas — dan la estructura visual de la caja
    const wire = new THREE.LineSegments(
      new THREE.EdgesGeometry(cajaGeo),
      new THREE.LineBasicMaterial({ color: 0x7BAFC8 })
    );
    wire.position.copy(cajaInt.position);
    this.grupoCamion.add(wire);

    // Suelo solido de la caja
    box(L, 0.06, AN, mChasis, 0, SUELO + 0.03, 0);

    // Montantes verticales en las 4 esquinas
    for (const [ex, ez] of [[-L/2,-AN/2],[-L/2,AN/2],[L/2,-AN/2],[L/2,AN/2]] as [number,number][]) {
      box(0.09, AL, 0.09, mChasis, ex, cajaY, ez);
    }

    // ── Chasis / bastidor ────────────────────────────────────
    // Se extiende bajo el trailer y la cabina
    box(L + LCAB, 0.22, AN + 0.15, mChasis, -LCAB / 2, BASE + 0.55, 0);

    // ── Cabina ────────────────────────────────────────────────
    // La cabina esta a la izquierda del trailer: centro en X = -(L/2 + LCAB/2)
    const cabX = -L / 2 - LCAB / 2;
    const cabH = AL + 0.3;
    const cabY = SUELO + cabH / 2;

    box(LCAB, cabH, AN,         mCabina, cabX, cabY, 0);

    // Parabrisas (pared derecha de la cabina, junto al trailer)
    box(0.07, cabH * 0.52, AN * 0.88, mVidrio,
        cabX + LCAB / 2 - 0.04, SUELO + cabH * 0.58, 0);

    // Ventanillas laterales
    for (const sz of [-(AN / 2 + 0.01), AN / 2 + 0.01]) {
      box(LCAB * 0.5, cabH * 0.28, 0.05, mVidrio,
          cabX - LCAB * 0.1, SUELO + cabH * 0.70, sz);
    }

    // Parachoques delantero
    box(0.25, 0.4, AN + 0.1, mChasis, cabX - LCAB / 2 - 0.05, BASE + 0.5, 0);

    // Luces delanteras
    const mLuz = new THREE.MeshStandardMaterial({ color: 0xFFEE88, roughness: 0.3 });
    for (const sz of [-AN / 2 + 0.2, AN / 2 - 0.2]) {
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 0.22), mLuz);
      l.position.set(cabX - LCAB / 2 - 0.02, SUELO + cabH * 0.42, sz);
      l.castShadow = true;
      this.grupoCamion.add(l);
    }

    // Ruedas
    // rotation.x = PI/2 → cilindro tumbado en Z → rueda vertical correcta
    const addRueda = (px: number, pz: number): void => {
      const cyl = (r: number, h: number, mat: THREE.Material) => {
        const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 24), mat);
        m.rotation.x = Math.PI / 2;
        m.position.set(px, RUED, pz);
        m.castShadow = m.receiveShadow = true;
        this.grupoCamion.add(m);
      };
      cyl(RUED,        0.30, mGoma);
      cyl(RUED * 0.62, 0.32, mLlanta);
      cyl(RUED * 0.2,  0.34,
        new THREE.MeshStandardMaterial({ color: 0xBBBBBB, roughness: 0.3, metalness: 0.9 }));
    };

    // Eje delantero bajo la cabina
    const xDel = cabX - LCAB * 0.25;
    addRueda(xDel,  AN / 2 + 0.18);
    addRueda(xDel, -AN / 2 - 0.18);

    // Dos ejes traseros del trailer (cerca del extremo derecho)
    addRueda(L / 2 - 1.6,  AN / 2 + 0.18);
    addRueda(L / 2 - 1.6, -AN / 2 - 0.18);
    addRueda(L / 2 - 0.2,  AN / 2 + 0.18);
    addRueda(L / 2 - 0.2, -AN / 2 - 0.18);

    // Paquetes 
    this.pintarPaquetes(L, AN, SUELO, AL);

    // Encuadre de camara centrado en el punto medio cabina+trailer
    const cx = -LCAB / 4;
    this.orb.r = (L + LCAB) * 1.6;
    this.lookAt = { x: cx, y: SUELO + AL * 0.5 };
    this.updateCamera();
  }

  private lookAt = { x: 0, y: 2.0 };

  /**
   * Pinta los paquetes marcados como "enCamion" en el servicio.
   * Si tienen posición del algoritmo la usa; si no, los coloca secuencialmente.
   * Si no hay ninguno cargado muestra unas cajas grises neutras de ejemplo. */
  private pintarPaquetes(L: number, AN: number, sueloY: number, AL: number): void {
    const enCamion = this.svc.paquetes().filter(p => p.enCamion);

    if (enCamion.length === 0) {
      this.pintarEjemplosGris(L, AN, sueloY, AL);
      return;
    }

    const base = sueloY + 0.08;

    enCamion.forEach(p => {
      // Dimensiones reales del paquete
      let pl = p.tipo === 'caja' ? (p.longitud ?? 1) : (p.diametro ?? 0.6);
      let ph = p.tipo === 'caja' ? (p.altura   ?? 1) : (p.alturaCil ?? 1);
      let pd = p.tipo === 'caja' ? (p.anchura  ?? 1) : (p.diametro ?? 0.6);

      // Recortar si supera el interior del trailer
      pl = Math.min(pl, L   - 0.1);
      ph = Math.min(ph, AL  - 0.1);
      pd = Math.min(pd, AN  - 0.1);

      let px: number, py: number, pz: number;

      if (p.posX !== undefined && p.posY !== undefined && p.posZ !== undefined) {
        // El algoritmo usa (0,0,0) = esquina frontal-baja-izquierda del trailer
        // Trailer en Three.js va de -L/2 a +L/2 en X, de -AN/2 a AN/2 en Z
        px = -L / 2 + p.posX + pl / 2;
        py = base + p.posY + ph / 2;
        pz = -AN / 2 + p.posZ + pd / 2;
      } else {
        // Sin posicion: apilar de izquierda a derecha por orden de ID
        const idx  = enCamion.indexOf(p);
        const xOff = idx * (pl + 0.08);
        px = -L / 2 + 0.1 + xOff + pl / 2;
        py = base + ph / 2;
        pz = 0;
        if (px + pl / 2 > L / 2 - 0.05) return;
      }

      if (py + ph / 2 > sueloY + AL - 0.04) return;

      const color = parseInt(p.color.replace('#', ''), 16);
      const geo   = new THREE.BoxGeometry(pl, ph, pd);
      const mesh  = new THREE.Mesh(geo,
        new THREE.MeshStandardMaterial({ color, roughness: 0.62, metalness: 0.04 }));
      mesh.position.set(px, py, pz);
      mesh.castShadow = mesh.receiveShadow = true;
      this.grupoCamion.add(mesh);

      const edge = new THREE.LineSegments(
        new THREE.EdgesGeometry(geo),
        new THREE.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.13 }));
      edge.position.copy(mesh.position);
      this.grupoCamion.add(edge);
    });
  }

  private pintarEjemplosGris(L: number, AN: number, sueloY: number, AL: number): void {
    const cols = [0x37474F, 0x455A64, 0x546E7A, 0x607D8B];
    const base = sueloY + 0.09;
    const cajas: [number, number, number, number, number][] = [
      [0.1, -AN/2+0.45, 1.1, 1.0,  0.72],
      [0.1,  AN/2-0.45, 1.1, 1.0,  0.72],
      [1.35, 0,         1.3, 1.2,   AN*0.70],
      [2.8, -AN/2+0.45, 1.0, 0.85, 0.72],
      [2.8,  AN/2-0.45, 1.0, 0.85, 0.72],
    ];
    const acc: Record<string, number> = {};
    cajas.forEach(([ox, oz, bl, bh, bd], i) => {
      if (bh > AL - 0.1 || bd > AN - 0.1) return;
      const k  = `${ox.toFixed(1)}_${oz.toFixed(1)}`;
      const ya = acc[k] ?? 0;
      const cy = base + ya + bh / 2;
      if (cy + bh / 2 > sueloY + AL - 0.05) return;
      const geo  = new THREE.BoxGeometry(bl, bh, bd);
      const mesh = new THREE.Mesh(geo,
        new THREE.MeshStandardMaterial({ color: cols[i % cols.length], roughness: 0.7 }));
      mesh.position.set(-L / 2 + ox + bl / 2, cy, oz);
      mesh.castShadow = mesh.receiveShadow = true;
      this.grupoCamion.add(mesh);
      acc[k] = ya + bh;
    });
  }

  // Loop 

  private startLoop = (): void => {
    this.animId = requestAnimationFrame(this.startLoop);
    this.renderer.render(this.scene, this.camera);
  };

  // Cámara 

  private updateCamera(): void {
    const { theta, phi, r } = this.orb;
    const lx = this.lookAt.x;
    const ly = this.lookAt.y;
    this.camera.position.set(
      lx + r * Math.sin(phi) * Math.sin(theta),
      r * Math.cos(phi),
      r * Math.sin(phi) * Math.cos(theta)
    );
    this.camera.lookAt(lx, ly, 0);
  }

  vistaPerspectiva(): void {
    this.orb = { theta: 0.55, phi: 1.05, r: (this.largo + 2.6) * 1.6 };
    this.updateCamera();
  }
  vistaFrontal(): void {
    this.orb = { theta: -Math.PI / 2, phi: 1.2, r: this.largo * 1.2 };
    this.updateCamera();
  }
  vistaLateral(): void {
    this.orb = { theta: 0.01, phi: 1.15, r: (this.largo + 2.6) * 1.5 };
    this.updateCamera();
  }
  vistaArriba(): void {
    this.orb = { theta: 0.55, phi: 0.1, r: (this.largo + 2.6) * 1.9 };
    this.updateCamera();
  }

  toggleRejilla(): void { this.grid.visible = this.mostrarRejilla; }
  toggleEjes():    void { this.axes.visible  = this.mostrarEjes; }

  // Raton 

  private bindMouse(): void {
    const cv = this.canvasRef.nativeElement;
    cv.addEventListener('mousedown', e => {
      this.drag = true;
      this.lastMouse = { x: e.clientX, y: e.clientY };
    });
    cv.addEventListener('mousemove', e => {
      if (!this.drag) return;
      const dx = e.clientX - this.lastMouse.x;
      const dy = e.clientY - this.lastMouse.y;
      this.lastMouse = { x: e.clientX, y: e.clientY };
      this.orb.theta -= dx * 0.007;
      this.orb.phi = Math.max(0.08, Math.min(1.5, this.orb.phi + dy * 0.007));
      this.updateCamera();
    });
    cv.addEventListener('mouseup',    () => this.drag = false);
    cv.addEventListener('mouseleave', () => this.drag = false);
    cv.addEventListener('wheel', e => {
      e.preventDefault();
      this.orb.r = Math.max(4, Math.min(100, this.orb.r + e.deltaY * 0.04));
      this.updateCamera();
    }, { passive: false });
  }

  private onResize = (): void => {
    const cv = this.canvasRef.nativeElement;
    const W = cv.parentElement!.clientWidth;
    const H = cv.parentElement!.clientHeight;
    this.renderer.setSize(W, H);
    this.camera.aspect = W / H;
    this.camera.updateProjectionMatrix();
  };

  cerrarSesion(): void { this.auth.logout(); }
  get nombreUsuario(): string { return this.auth.getNombreUsuario(); }
}
