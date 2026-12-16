import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { Water } from 'three/examples/jsm/objects/Water.js';
import type {
  CameraPreset,
  CityLayout,
  CityTheme,
  FacadeMaterialKind,
  PlacedBuilding,
  PlacedDistrict,
} from '../types/city';

export interface HoverEvent {
  building: PlacedBuilding | null;
  screenX: number;
  screenY: number;
}

export interface CitySceneCallbacks {
  onHover: (event: HoverEvent) => void;
  onSelect: (building: PlacedBuilding | null) => void;
  onFpsUpdate: (fps: number) => void;
  onLoadProgress?: (progress: number) => void;
}

interface FlyAnimation {
  startPos: THREE.Vector3;
  endPos: THREE.Vector3;
  startTarget: THREE.Vector3;
  endTarget: THREE.Vector3;
  startTime: number;
  durationMs: number;
}

interface FacadeAssetSpec {
  colorUrl: string;
  normalUrl?: string;
  roughness: number;
  metalness: number;
}

const FACADE_SPECS: Record<FacadeMaterialKind, FacadeAssetSpec> = {
  'glass-blue': {
    colorUrl: '/textures/facade_glass_blue.jpg',
    roughness: 0.18,
    metalness: 0.68,
  },
  bronze: {
    colorUrl: '/textures/facade_bronze.jpg',
    roughness: 0.34,
    metalness: 0.52,
  },
  steel: {
    colorUrl: '/textures/facade_steel.jpg',
    roughness: 0.24,
    metalness: 0.62,
  },
  limestone: {
    colorUrl: '/textures/facade_limestone.jpg',
    roughness: 0.68,
    metalness: 0.08,
  },
  obsidian: {
    colorUrl: '/textures/pbr/facade_obsidian_color.jpg',
    normalUrl: '/textures/pbr/facade_obsidian_normal.jpg',
    roughness: 0.3,
    metalness: 0.55,
  },
  modern: {
    colorUrl: '/textures/pbr/facade_modern_color.jpg',
    normalUrl: '/textures/pbr/facade_modern_normal.jpg',
    roughness: 0.44,
    metalness: 0.34,
  },
};

function createSlopedRoofGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.5, 0);
  shape.lineTo(0.5, 0);
  shape.lineTo(0.5, 1);
  shape.lineTo(-0.5, 0.14);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false });
  geo.translate(0, 0, -0.5);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Vertex-colored lush coastal mountain range surrounding the far harbor
 * (deep pine-forested lower slopes transitioning into misty granite ridges).
 */
function createForestedCoastalMountains(): THREE.Mesh {
  const segments = 144;
  const innerR = 250;
  const outerR = 430;
  const geo = new THREE.RingGeometry(innerR, outerR, segments, 12);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const lowColor = new THREE.Color(0x1f3328);   // Deep coastal forest green
  const midColor = new THREE.Color(0x364a3e);   // Pine hillside
  const peakColor = new THREE.Color(0x5d6770);  // Misty granite ridge
  const tmpColor = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    const t = Math.max(0, Math.min(1, (r - innerR) / (outerR - innerR)));
    const angle = Math.atan2(z, x);

    const ridge1 = Math.sin(angle * 3.0 + 0.5) * 0.5 + 0.5;
    const ridge2 = Math.sin(angle * 6.0 - 1.3) * 0.5 + 0.5;
    const ridge3 = Math.cos(angle * 11.0 + 2.2) * 0.5 + 0.5;
    const ridge4 = Math.sin(angle * 19.0 + 0.3) * 0.5 + 0.5;

    // Gentle open ocean channel on one side
    const bayChannel = 0.25 + 0.75 * (1 - Math.exp(-Math.pow(angle - 0.9, 2) * 1.4));
    const envelope = Math.pow(Math.sin(t * Math.PI), 1.2);
    const h =
      (ridge1 * 24 + ridge2 * 13 + ridge3 * 5.5 + ridge4 * 2.2) * envelope * bayChannel - 1.6;

    pos.setY(i, h);

    const hNorm = Math.max(0, Math.min(1, (h + 1) / 36));
    if (hNorm < 0.55) {
      tmpColor.copy(lowColor).lerp(midColor, hNorm / 0.55);
    } else {
      tmpColor.copy(midColor).lerp(peakColor, (hNorm - 0.55) / 0.45);
    }
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.94,
    metalness: 0.02,
  });
  return new THREE.Mesh(geo, mat);
}

interface PickableBucket {
  mesh: THREE.InstancedMesh;
  buildings: PlacedBuilding[];
}

interface FerryActor {
  group: THREE.Group;
  orbitRadius: number;
  angle: number;
  speed: number;
}

interface BridgeCar {
  mesh: THREE.Mesh;
  zOffset: number;
  speed: number;
  laneX: number;
}

export class CityScene {
  private container: HTMLElement;
  private callbacks: CitySceneCallbacks;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;

  private cityGroup: THREE.Group;
  private envGroup: THREE.Group;

  // Real PBR & HDRI assets
  private pmremGenerator: THREE.PMREMGenerator;
  private hdriTextures = new Map<CityTheme, THREE.Texture>();
  private hdriEnvs = new Map<CityTheme, THREE.Texture>();
  private skyDuskBackdrop: THREE.Texture | null = null;
  private facadeMaterials = new Map<FacadeMaterialKind, THREE.MeshStandardMaterial>();
  private loadedTextures: THREE.Texture[] = [];

  private asphaltMat: THREE.MeshStandardMaterial;
  private concreteMat: THREE.MeshStandardMaterial;
  private grassMat: THREE.MeshStandardMaterial;
  private roofMat: THREE.MeshStandardMaterial;
  private lampBulbMat: THREE.MeshBasicMaterial;
  private aviationLightMat: THREE.MeshBasicMaterial;

  // Real planar mirror Water + scenery
  private water: Water;
  private mountainMesh: THREE.Mesh;
  private ferries: FerryActor[] = [];
  private bridgeCars: BridgeCar[] = [];
  private bridgeStartZ = 0;
  private bridgeEndZ = -260;

  // Lights
  private hemiLight!: THREE.HemisphereLight;
  private sunLight!: THREE.DirectionalLight;
  private rimLight!: THREE.DirectionalLight;

  // Pickable building buckets
  private pickableBuckets: PickableBucket[] = [];
  private buildingBuckets = new Map<
    number,
    Array<{ mesh: THREE.InstancedMesh; instanceIdx: number }>
  >();
  private districtLabels: THREE.Sprite[] = [];
  private districtBorders = new Map<
    string,
    { line: THREE.LineSegments; baseColor: THREE.Color }
  >();
  private highlightedDistrict: string | null = null;

  private selectionRing: THREE.Mesh;
  private selectionEdges: THREE.LineSegments;
  private hoverRing: THREE.Mesh;

  private layout: CityLayout | null = null;
  private theme: CityTheme = 'golden';
  private hoveredIndex = -1;
  private selectedIndex = -1;

  private activeLanguageFilter: string | null = null;
  private minHeatFilter = 0;

  // Reusable math scratch objects
  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2(-10, -10);
  private pointerScreen = { x: 0, y: 0 };
  private pointerMoved = false;
  private pointerDownPos = { x: 0, y: 0 };
  private scratchColor = new THREE.Color();
  private scratchMatrix = new THREE.Matrix4();
  private scratchPos = new THREE.Vector3();
  private scratchScale = new THREE.Vector3();
  private scratchQuat = new THREE.Quaternion();
  private scratchForward = new THREE.Vector3();
  private scratchRight = new THREE.Vector3();
  private upVec = new THREE.Vector3(0, 1, 0);

  private flyAnim: FlyAnimation | null = null;
  private keysPressed = new Set<string>();
  private rafId: number | null = null;
  private isHidden = false;
  private disposed = false;

  private frameCount = 0;
  private lastFpsTime = performance.now();
  private lastFrameTime = performance.now();
  private resizeObserver: ResizeObserver;

  constructor(container: HTMLElement, callbacks: CitySceneCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x283548);
    this.scene.fog = new THREE.FogExp2(0x7d8a9c, 0.0017);

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.6, 1200);
    this.camera.position.set(66, 42, 78);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.setSize(width, height);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.pmremGenerator.compileEquirectangularShader();

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.055;
    this.controls.rotateSpeed = 0.56;
    this.controls.zoomSpeed = 0.85;
    this.controls.panSpeed = 0.8;
    this.controls.minDistance = 12;
    this.controls.maxDistance = 310;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.035;

    this.controls.addEventListener('start', () => {
      this.flyAnim = null;
    });

    // Real PBR ground & architectural materials
    this.asphaltMat = new THREE.MeshStandardMaterial({
      color: 0x62676f,
      roughness: 0.88,
      metalness: 0.08,
    });
    this.concreteMat = new THREE.MeshStandardMaterial({
      color: 0x9aa0a6,
      roughness: 0.82,
      metalness: 0.06,
    });
    this.grassMat = new THREE.MeshStandardMaterial({
      color: 0x6e8562,
      roughness: 0.92,
      metalness: 0.02,
    });
    this.roofMat = new THREE.MeshStandardMaterial({
      color: 0x454c57,
      roughness: 0.82,
      metalness: 0.18,
    });
    this.lampBulbMat = new THREE.MeshBasicMaterial({ color: 0xffe0a8 });
    this.aviationLightMat = new THREE.MeshBasicMaterial({ color: 0xff4b4b });

    // Real Planar-Reflective Harbor Water (mirrors the entire skyline, bridge & mountains!)
    const waterGeo = new THREE.PlaneGeometry(1100, 1100);
    const waterNormals = new THREE.TextureLoader().load('/textures/waternormals.jpg', (tex) => {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
    });
    waterNormals.wrapS = THREE.RepeatWrapping;
    waterNormals.wrapT = THREE.RepeatWrapping;
    this.loadedTextures.push(waterNormals);

    this.water = new Water(waterGeo, {
      textureWidth: 512,
      textureHeight: 512,
      waterNormals,
      sunDirection: new THREE.Vector3(0.6, 0.35, 0.5).normalize(),
      sunColor: 0xffc882,
      waterColor: 0x16364d,
      distortionScale: 1.9,
      fog: true,
    });
    this.water.rotation.x = -Math.PI / 2;
    this.water.position.y = -0.9;
    this.scene.add(this.water);

    // Forested coastal mountain range across the harbor
    this.mountainMesh = createForestedCoastalMountains();
    this.mountainMesh.position.y = -0.8;
    this.scene.add(this.mountainMesh);

    this.setupLighting();

    this.envGroup = new THREE.Group();
    this.cityGroup = new THREE.Group();
    this.scene.add(this.envGroup);
    this.scene.add(this.cityGroup);

    this.selectionRing = this.createHighlightRing(0xffe7bd, 0.95);
    this.selectionEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)),
      new THREE.LineBasicMaterial({
        color: 0xffe7bd,
        transparent: true,
        opacity: 0.72,
      })
    );
    this.hoverRing = this.createHighlightRing(0xf1f5f9, 0.55);
    this.selectionRing.visible = false;
    this.selectionEdges.visible = false;
    this.hoverRing.visible = false;
    this.scene.add(this.selectionRing);
    this.scene.add(this.selectionEdges);
    this.scene.add(this.hoverRing);

    this.initFacadeMaterials();
    this.loadRealAssets();
    this.applyTheme('golden');

    this.bindEvents();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    this.animate();
  }

  private initFacadeMaterials(): void {
    (Object.entries(FACADE_SPECS) as Array<[FacadeMaterialKind, FacadeAssetSpec]>).forEach(
      ([kind, spec]) => {
        const mat = new THREE.MeshStandardMaterial({
          color: 0xffffff,
          roughness: spec.roughness,
          metalness: spec.metalness,
          emissive: 0xffdfad,
          emissiveIntensity: 0.14,
          envMapIntensity: 1.15,
        });
        this.facadeMaterials.set(kind, mat);
      }
    );
  }

  private loadRealAssets(): void {
    const texLoader = new THREE.TextureLoader();
    const rgbeLoader = new RGBELoader();
    const maxAniso = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());

    const totalSteps = 14;
    let done = 0;
    const tick = () => {
      done++;
      this.callbacks.onLoadProgress?.(Math.min(1, done / totalSteps));
    };

    const loadTiled = (
      url: string,
      repeat: number,
      isSRGB: boolean,
      onReady: (tex: THREE.Texture) => void
    ) => {
      texLoader.load(
        url,
        (tex) => {
          tex.wrapS = THREE.RepeatWrapping;
          tex.wrapT = THREE.RepeatWrapping;
          tex.repeat.set(repeat, repeat);
          if (isSRGB) tex.colorSpace = THREE.SRGBColorSpace;
          tex.anisotropy = maxAniso;
          this.loadedTextures.push(tex);
          onReady(tex);
          tick();
        },
        undefined,
        () => tick()
      );
    };

    // 1. Load 6 real photorealistic skyscraper facades (+ NormalGL where available)
    (Object.entries(FACADE_SPECS) as Array<[FacadeMaterialKind, FacadeAssetSpec]>).forEach(
      ([kind, spec]) => {
        loadTiled(spec.colorUrl, 1, true, (tex) => {
          const mat = this.facadeMaterials.get(kind);
          if (mat) {
            mat.map = tex;
            mat.emissiveMap = tex;
            mat.needsUpdate = true;
          }
        });
        if (spec.normalUrl) {
          texLoader.load(spec.normalUrl, (nTex) => {
            nTex.wrapS = THREE.RepeatWrapping;
            nTex.wrapT = THREE.RepeatWrapping;
            this.loadedTextures.push(nTex);
            const mat = this.facadeMaterials.get(kind);
            if (mat) {
              mat.normalMap = nTex;
              mat.normalScale.set(0.65, 0.65);
              mat.needsUpdate = true;
            }
          });
        }
      }
    );

    // 2. Load real CC0 PBR Ground Maps (Asphalt, Concrete, Grass)
    loadTiled('/textures/pbr/asphalt_color.jpg', 18, true, (t) => {
      this.asphaltMat.map = t;
      this.asphaltMat.needsUpdate = true;
    });
    texLoader.load('/textures/pbr/asphalt_normal.jpg', (n) => {
      n.wrapS = THREE.RepeatWrapping;
      n.wrapT = THREE.RepeatWrapping;
      n.repeat.set(18, 18);
      this.loadedTextures.push(n);
      this.asphaltMat.normalMap = n;
      this.asphaltMat.normalScale.set(0.5, 0.5);
      this.asphaltMat.needsUpdate = true;
    });

    loadTiled('/textures/pbr/concrete_color.jpg', 14, true, (t) => {
      this.concreteMat.map = t;
      this.concreteMat.needsUpdate = true;
    });
    texLoader.load('/textures/pbr/concrete_normal.jpg', (n) => {
      n.wrapS = THREE.RepeatWrapping;
      n.wrapT = THREE.RepeatWrapping;
      n.repeat.set(14, 14);
      this.loadedTextures.push(n);
      this.concreteMat.normalMap = n;
      this.concreteMat.normalScale.set(0.55, 0.55);
      this.concreteMat.needsUpdate = true;
    });

    loadTiled('/textures/pbr/grass_color.jpg', 12, true, (t) => {
      this.grassMat.map = t;
      this.grassMat.needsUpdate = true;
    });

    // 3. Load 3 Real Poly Haven CC0 HDRIs + bespoke deep blue-hour dusk sky backdrop
    texLoader.load('/textures/sky_dusk.jpg', (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.mapping = THREE.EquirectangularReflectionMapping;
      this.loadedTextures.push(tex);
      this.skyDuskBackdrop = tex;
      if (this.theme === 'dusk') this.applyTheme('dusk');
    });

    const hdriList: Array<[CityTheme, string]> = [
      ['golden', '/textures/hdri/golden.hdr'],
      ['dusk', '/textures/hdri/dusk.hdr'],
      ['day', '/textures/hdri/day.hdr'],
    ];

    for (const [mood, url] of hdriList) {
      rgbeLoader.load(
        url,
        (hdr) => {
          hdr.mapping = THREE.EquirectangularReflectionMapping;
          const env = this.pmremGenerator.fromEquirectangular(hdr).texture;
          this.hdriTextures.set(mood, hdr);
          this.hdriEnvs.set(mood, env);
          if (this.theme === mood) {
            this.applyTheme(mood);
          }
          tick();
        },
        undefined,
        () => tick()
      );
    }
  }

  private setupLighting(): void {
    this.hemiLight = new THREE.HemisphereLight(0xffe6c7, 0x263245, 0.85);
    this.scene.add(this.hemiLight);

    // Shadow-casting architectural sun light
    this.sunLight = new THREE.DirectionalLight(0xffd093, 2.5);
    this.sunLight.position.set(110, 72, 85);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.width = 2048;
    this.sunLight.shadow.mapSize.height = 2048;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 360;
    const d = 115;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight(0x7ca2d4, 0.75);
    this.rimLight.position.set(-95, 68, -95);
    this.scene.add(this.rimLight);
  }

  public setTheme(theme: CityTheme): void {
    this.theme = theme;
    this.applyTheme(theme);
  }

  private applyTheme(theme: CityTheme): void {
    const hdrBg = this.hdriTextures.get(theme);
    const hdrEnv = this.hdriEnvs.get(theme);
    const waterUniforms = this.water.material.uniforms;

    if (theme === 'golden') {
      if (hdrBg && hdrEnv) {
        this.scene.background = hdrBg;
        this.scene.environment = hdrEnv;
      } else {
        this.scene.background = new THREE.Color(0x8a7d72);
      }
      this.scene.environmentIntensity = 0.95;
      this.scene.backgroundIntensity = 1.1;
      this.scene.fog = new THREE.FogExp2(0x9a887a, 0.0014);

      this.hemiLight.color.setHex(0xffdfc2);
      this.hemiLight.groundColor.setHex(0x3a404a);
      this.hemiLight.intensity = 0.92;

      this.sunLight.color.setHex(0xffbe73);
      this.sunLight.intensity = 2.8;
      this.sunLight.position.set(125, 56, 72);

      this.rimLight.color.setHex(0x88a9cc);
      this.rimLight.intensity = 0.7;

      waterUniforms['sunColor'].value.setHex(0xffb866);
      waterUniforms['waterColor'].value.setHex(0x16344a);
      waterUniforms['sunDirection'].value.copy(this.sunLight.position).normalize();

      this.lampBulbMat.color.setHex(0xffe2a8);
      this.renderer.toneMappingExposure = 1.0;
      this.facadeMaterials.forEach((m) => {
        m.emissiveIntensity = 0.16;
      });
    } else if (theme === 'day') {
      if (hdrBg && hdrEnv) {
        this.scene.background = hdrBg;
        this.scene.environment = hdrEnv;
      } else {
        this.scene.background = new THREE.Color(0xaec8e4);
      }
      this.scene.environmentIntensity = 1.0;
      this.scene.backgroundIntensity = 1.0;
      this.scene.fog = new THREE.FogExp2(0xc4d8ec, 0.0012);

      this.hemiLight.color.setHex(0xf0f6ff);
      this.hemiLight.groundColor.setHex(0x525a66);
      this.hemiLight.intensity = 1.15;

      this.sunLight.color.setHex(0xfff6e5);
      this.sunLight.intensity = 2.55;
      this.sunLight.position.set(115, 150, 90);

      this.rimLight.color.setHex(0x9fc2e6);
      this.rimLight.intensity = 0.65;

      waterUniforms['sunColor'].value.setHex(0xfff5e0);
      waterUniforms['waterColor'].value.setHex(0x185778);
      waterUniforms['sunDirection'].value.copy(this.sunLight.position).normalize();

      this.lampBulbMat.color.setHex(0xe2e8f0);
      this.renderer.toneMappingExposure = 0.96;
      this.facadeMaterials.forEach((m) => {
        m.emissiveIntensity = 0.03;
      });
    } else {
      // Deep Blue-Hour Dusk (rich cobalt twilight sky + glowing office interiors)
      if (this.skyDuskBackdrop) {
        this.scene.background = this.skyDuskBackdrop;
      } else if (hdrBg) {
        this.scene.background = hdrBg;
      } else {
        this.scene.background = new THREE.Color(0x0e1729);
      }
      if (hdrEnv) this.scene.environment = hdrEnv;
      this.scene.environmentIntensity = 0.42;
      this.scene.backgroundIntensity = 0.85;
      this.scene.fog = new THREE.FogExp2(0x131e33, 0.0018);

      this.hemiLight.color.setHex(0x6e8cb8);
      this.hemiLight.groundColor.setHex(0x101724);
      this.hemiLight.intensity = 0.55;

      this.sunLight.color.setHex(0xffb478);
      this.sunLight.intensity = 0.9;
      this.sunLight.position.set(120, 38, 75);

      this.rimLight.color.setHex(0x5882c4);
      this.rimLight.intensity = 0.72;

      waterUniforms['sunColor'].value.setHex(0xffa45c);
      waterUniforms['waterColor'].value.setHex(0x0a1c30);
      waterUniforms['sunDirection'].value.copy(this.sunLight.position).normalize();

      this.lampBulbMat.color.setHex(0xffd28a);
      this.renderer.toneMappingExposure = 1.06;
      this.facadeMaterials.forEach((m) => {
        m.emissiveIntensity = 0.44;
      });
    }
  }

  private createHighlightRing(hex: number, opacity: number): THREE.Mesh {
    const geo = new THREE.RingGeometry(0.7, 0.84, 4);
    geo.rotateX(-Math.PI / 2);
    geo.rotateY(Math.PI / 4);
    const mat = new THREE.MeshBasicMaterial({
      color: hex,
      transparent: true,
      opacity,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    return new THREE.Mesh(geo, mat);
  }

  private createDistrictLabelSprite(text: string): THREE.Sprite {
    const label = text.length > 22 ? `${text.slice(0, 20)}…` : text;
    const canvas = document.createElement('canvas');
    const tmpCtx = canvas.getContext('2d');
    const font = '500 24px -apple-system, BlinkMacSystemFont, Inter, sans-serif';
    let textW = 110;
    if (tmpCtx) {
      tmpCtx.font = font;
      textW = Math.ceil(tmpCtx.measureText(label).width);
    }

    const padX = 28;
    const pillW = Math.max(96, Math.min(420, textW + padX * 2));
    const pillH = 44;
    canvas.width = pillW + 12;
    canvas.height = pillH + 12;

    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = 'rgba(13, 18, 28, 0.78)';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(6, 6, pillW, pillH, 12);
      ctx.fill();
      ctx.stroke();

      ctx.font = font;
      ctx.fillStyle = 'rgba(248, 250, 252, 0.94)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, canvas.width / 2, canvas.height / 2 + 1);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      opacity: 0.84,
      depthTest: true,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(mat);
    const aspect = canvas.width / canvas.height;
    const worldH = 1.3;
    sprite.scale.set(worldH * aspect, worldH, 1);
    return sprite;
  }

  /**
   * Builds the real-life waterfront peninsula, lush park strips, concrete seawall,
   * iconic cable-stayed harbor bridge, gliding ferries, streetlamps, and trees.
   */
  private buildCoastalScenery(layout: CityLayout): void {
    this.clearGroup(this.envGroup);
    this.ferries = [];
    this.bridgeCars = [];

    const { minX, maxX, minZ, maxZ, radius } = layout.bounds;
    const margin = 15;
    const islandW = Math.max(52, maxX - minX + margin * 2);
    const islandD = Math.max(52, maxZ - minZ + margin * 2);
    const cx = (minX + maxX) / 2;
    const cz = (minZ + maxZ) / 2;

    // 1. Real CC0 Asphalt city roadway deck (receives real shadows!)
    const deckGeo = new THREE.BoxGeometry(islandW, 0.85, islandD);
    const deck = new THREE.Mesh(deckGeo, this.asphaltMat);
    deck.position.set(cx, -0.44, cz);
    deck.receiveShadow = true;
    this.envGroup.add(deck);

    // 2. Real CC0 Concrete seawall quay & pedestrian waterfront promenade
    const wallGeo = new THREE.BoxGeometry(islandW + 4.4, 1.5, islandD + 4.4);
    const wall = new THREE.Mesh(wallGeo, this.concreteMat);
    wall.position.set(cx, -1.16, cz);
    wall.receiveShadow = true;
    this.envGroup.add(wall);

    // 3. Lush Waterfront Park Grass Strips along all 4 sides of the promenade
    const parkThick = 4.6;
    const parkY = 0.02;
    const parkStrips: Array<[number, number, number, number]> = [
      [cx, cz + islandD / 2 - parkThick / 2 - 1.2, islandW - 6, parkThick],
      [cx, cz - islandD / 2 + parkThick / 2 + 1.2, islandW - 6, parkThick],
      [cx + islandW / 2 - parkThick / 2 - 1.2, cz, parkThick, islandD - 14],
      [cx - islandW / 2 + parkThick / 2 + 1.2, cz, parkThick, islandD - 14],
    ];
    for (const [px, pz, pw, pd] of parkStrips) {
      const pGeo = new THREE.BoxGeometry(pw, 0.14, pd);
      const pMesh = new THREE.Mesh(pGeo, this.grassMat);
      pMesh.position.set(px, parkY, pz);
      pMesh.receiveShadow = true;
      this.envGroup.add(pMesh);
    }

    // 4. Iconic Cable-Stayed Harbor Bridge spanning from north quay toward coastal mountains
    const bridgeX = cx - islandW * 0.12;
    this.bridgeStartZ = cz - islandD / 2 - 1.5;
    this.bridgeEndZ = this.bridgeStartZ - 235;
    const bridgeLen = Math.abs(this.bridgeEndZ - this.bridgeStartZ);
    const bridgeMidZ = (this.bridgeStartZ + this.bridgeEndZ) / 2;
    const deckY = 3.2;

    const bridgeDeckGeo = new THREE.BoxGeometry(4.2, 0.55, bridgeLen);
    const bridgeDeck = new THREE.Mesh(bridgeDeckGeo, this.concreteMat);
    bridgeDeck.position.set(bridgeX, deckY, bridgeMidZ);
    bridgeDeck.castShadow = true;
    bridgeDeck.receiveShadow = true;
    this.envGroup.add(bridgeDeck);

    // Concrete bridge abutment & sloped approach ramp landing smoothly onto the peninsula
    const rampLen = 12;
    const rampGeo = new THREE.BoxGeometry(4.2, 0.55, rampLen);
    const rampMesh = new THREE.Mesh(rampGeo, this.concreteMat);
    rampMesh.position.set(bridgeX, deckY / 2, this.bridgeStartZ + rampLen / 2 - 0.3);
    rampMesh.rotation.x = Math.atan2(deckY, rampLen);
    rampMesh.castShadow = true;
    rampMesh.receiveShadow = true;
    this.envGroup.add(rampMesh);

    const abutmentGeo = new THREE.BoxGeometry(5.2, deckY + 1.2, 3.2);
    const abutment = new THREE.Mesh(abutmentGeo, this.concreteMat);
    abutment.position.set(bridgeX, (deckY - 1.2) / 2, this.bridgeStartZ + 0.6);
    abutment.castShadow = true;
    abutment.receiveShadow = true;
    this.envGroup.add(abutment);

    // Twin architectural concrete cable-stayed pylons + fan cables
    const pylonZPositions = [this.bridgeStartZ - 72, this.bridgeStartZ - 165];
    const pylonH = 34;
    const cablePositions: number[] = [];

    for (const pz of pylonZPositions) {
      const legGeo = new THREE.BoxGeometry(0.9, pylonH, 1.3);
      const leftLeg = new THREE.Mesh(legGeo, this.concreteMat);
      leftLeg.position.set(bridgeX - 2.3, pylonH / 2 - 2, pz);
      leftLeg.castShadow = true;
      this.envGroup.add(leftLeg);

      const rightLeg = new THREE.Mesh(legGeo, this.concreteMat);
      rightLeg.position.set(bridgeX + 2.3, pylonH / 2 - 2, pz);
      rightLeg.castShadow = true;
      this.envGroup.add(rightLeg);

      // Crossbeams
      const beamGeo = new THREE.BoxGeometry(5.2, 1.1, 1.1);
      const upperBeam = new THREE.Mesh(beamGeo, this.concreteMat);
      upperBeam.position.set(bridgeX, pylonH - 6, pz);
      this.envGroup.add(upperBeam);

      const lowerBeam = new THREE.Mesh(beamGeo, this.concreteMat);
      lowerBeam.position.set(bridgeX, deckY + 9, pz);
      this.envGroup.add(lowerBeam);

      // Red aviation warning beacons on pylon tops
      const avGeo = new THREE.SphereGeometry(0.24, 6, 6);
      const avL = new THREE.Mesh(avGeo, this.aviationLightMat);
      avL.position.set(bridgeX - 2.3, pylonH - 1.7, pz);
      this.envGroup.add(avL);
      const avR = new THREE.Mesh(avGeo, this.aviationLightMat);
      avR.position.set(bridgeX + 2.3, pylonH - 1.7, pz);
      this.envGroup.add(avR);

      // Steel stay cables fanning out to both sides of the bridge deck
      for (let k = 1; k <= 7; k++) {
        const spanZ = k * 7.2;
        const anchorY = pylonH - 3.5 - k * 1.4;
        for (const side of [-2.05, 2.05]) {
          cablePositions.push(
            bridgeX + side, anchorY, pz,
            bridgeX + side, deckY + 0.3, pz + spanZ,
            bridgeX + side, anchorY, pz,
            bridgeX + side, deckY + 0.3, pz - spanZ
          );
        }
      }
    }

    const cableGeo = new THREE.BufferGeometry();
    cableGeo.setAttribute('position', new THREE.Float32BufferAttribute(cablePositions, 3));
    const cableMat = new THREE.LineBasicMaterial({
      color: 0xd8e0ea,
      transparent: true,
      opacity: 0.65,
    });
    this.envGroup.add(new THREE.LineSegments(cableGeo, cableMat));

    // Tiny moving cars crossing the harbor bridge (warm headlights / red taillights)
    const carGeo = new THREE.BoxGeometry(0.45, 0.28, 0.95);
    const headMat = new THREE.MeshBasicMaterial({ color: 0xfff0c8 });
    const tailMat = new THREE.MeshBasicMaterial({ color: 0xff5a5a });
    for (let i = 0; i < 12; i++) {
      const goingNorth = i % 2 === 0;
      const car = new THREE.Mesh(carGeo, goingNorth ? tailMat : headMat);
      const laneX = bridgeX + (goingNorth ? 0.9 : -0.9);
      const zOffset = this.bridgeStartZ - (i / 12) * bridgeLen;
      car.position.set(laneX, deckY + 0.42, zOffset);
      this.envGroup.add(car);
      this.bridgeCars.push({
        mesh: car,
        zOffset,
        speed: goingNorth ? -14 - (i % 3) * 3 : 14 + (i % 3) * 3,
        laneX,
      });
    }

    // 5. Gliding Harbor Ferries cruising around the bay
    const hullMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.4 });
    const deckMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.5 });
    const cabinGlowMat = new THREE.MeshBasicMaterial({ color: 0xffe0a3 });
    for (let i = 0; i < 5; i++) {
      const ferry = new THREE.Group();
      const hull = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.65, 4.4), hullMat);
      hull.position.y = 0.2;
      ferry.add(hull);
      const upper = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.55, 2.8), deckMat);
      upper.position.set(0, 0.72, -0.2);
      ferry.add(upper);
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.2, 2.2), cabinGlowMat);
      cabin.position.set(0, 0.68, -0.2);
      ferry.add(cabin);

      const orbitRadius = Math.max(islandW, islandD) * 0.72 + 16 + i * 14;
      const angle = (i / 5) * Math.PI * 2 + 0.4;
      ferry.position.set(
        cx + Math.cos(angle) * orbitRadius,
        -0.82,
        cz + Math.sin(angle) * orbitRadius
      );
      this.envGroup.add(ferry);
      this.ferries.push({
        group: ferry,
        orbitRadius,
        angle,
        speed: (i % 2 === 0 ? 1 : -1) * (0.025 + i * 0.005),
      });
    }

    // 6. Instanced Promenade Streetlamps & Lush Urban Park Trees
    const treePositions: Array<{ x: number; z: number; scale: number }> = [];
    const lampPositions: Array<{ x: number; z: number }> = [];

    const halfW = islandW / 2 - 1.2;
    const halfD = islandD / 2 - 1.2;
    const lampStep = 12;

    for (let x = -halfW; x <= halfW; x += lampStep) {
      lampPositions.push({ x: cx + x, z: cz + halfD });
      lampPositions.push({ x: cx + x, z: cz - halfD });
      if (Math.abs(x) < halfW - 3) {
        treePositions.push({ x: cx + x + 3.4, z: cz + halfD - 2.6, scale: 0.9 + (Math.abs(x) % 3) * 0.16 });
        treePositions.push({ x: cx + x + 3.4, z: cz - halfD + 2.6, scale: 0.9 + (Math.abs(x + 1) % 3) * 0.16 });
      }
    }
    for (let z = -halfD + lampStep; z <= halfD - lampStep; z += lampStep) {
      lampPositions.push({ x: cx + halfW, z: cz + z });
      lampPositions.push({ x: cx - halfW, z: cz + z });
      treePositions.push({ x: cx + halfW - 2.6, z: cz + z + 3.5, scale: 0.95 + (Math.abs(z) % 3) * 0.14 });
      treePositions.push({ x: cx - halfW + 2.6, z: cz + z + 3.5, scale: 0.95 + (Math.abs(z + 2) % 3) * 0.14 });
    }

    for (const d of layout.districts) {
      const ox = d.width / 2 + 1.3;
      const oz = d.depth / 2 + 1.3;
      treePositions.push({ x: d.x + ox, z: d.z + oz, scale: 0.85 });
      treePositions.push({ x: d.x - ox, z: d.z - oz, scale: 0.8 });
    }

    if (treePositions.length > 0) {
      const trunkGeo = new THREE.CylinderGeometry(0.1, 0.17, 1.2, 6);
      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x42352a, roughness: 0.92 });
      const trunkMesh = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);

      const canopyGeo = new THREE.IcosahedronGeometry(0.92, 1);
      const canopyMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.86,
        metalness: 0.02,
      });
      const canopyLower = new THREE.InstancedMesh(canopyGeo, canopyMat, treePositions.length);
      const canopyUpper = new THREE.InstancedMesh(canopyGeo, canopyMat, treePositions.length);
      canopyLower.castShadow = true;
      canopyUpper.castShadow = true;

      const greens = [
        new THREE.Color(0x2e5239),
        new THREE.Color(0x3a6144),
        new THREE.Color(0x456b49),
        new THREE.Color(0x33573d),
      ];

      treePositions.forEach((tp, idx) => {
        this.scratchPos.set(tp.x, 0.6 * tp.scale, tp.z);
        this.scratchScale.set(tp.scale, tp.scale, tp.scale);
        this.scratchMatrix.compose(this.scratchPos, this.scratchQuat, this.scratchScale);
        trunkMesh.setMatrixAt(idx, this.scratchMatrix);

        this.scratchPos.set(tp.x, 1.56 * tp.scale, tp.z);
        this.scratchScale.set(tp.scale * 1.12, tp.scale * 0.85, tp.scale * 1.02);
        this.scratchMatrix.compose(this.scratchPos, this.scratchQuat, this.scratchScale);
        canopyLower.setMatrixAt(idx, this.scratchMatrix);
        canopyLower.setColorAt(idx, greens[idx % greens.length]);

        const ox = ((idx % 3) - 1) * 0.26 * tp.scale;
        const oz = (((idx + 1) % 3) - 1) * 0.24 * tp.scale;
        this.scratchPos.set(tp.x + ox, 2.12 * tp.scale, tp.z + oz);
        this.scratchScale.set(tp.scale * 0.74, tp.scale * 0.78, tp.scale * 0.74);
        this.scratchMatrix.compose(this.scratchPos, this.scratchQuat, this.scratchScale);
        canopyUpper.setMatrixAt(idx, this.scratchMatrix);
        canopyUpper.setColorAt(idx, greens[(idx + 2) % greens.length]);
      });

      trunkMesh.instanceMatrix.needsUpdate = true;
      canopyLower.instanceMatrix.needsUpdate = true;
      canopyUpper.instanceMatrix.needsUpdate = true;
      if (canopyLower.instanceColor) canopyLower.instanceColor.needsUpdate = true;
      if (canopyUpper.instanceColor) canopyUpper.instanceColor.needsUpdate = true;
      this.envGroup.add(trunkMesh);
      this.envGroup.add(canopyLower);
      this.envGroup.add(canopyUpper);
    }

    if (lampPositions.length > 0) {
      const postGeo = new THREE.CylinderGeometry(0.04, 0.06, 2.3, 5);
      const postMat = new THREE.MeshStandardMaterial({ color: 0x2d3440, roughness: 0.5, metalness: 0.7 });
      const postMesh = new THREE.InstancedMesh(postGeo, postMat, lampPositions.length);
      const bulbGeo = new THREE.SphereGeometry(0.17, 8, 6);
      const bulbMesh = new THREE.InstancedMesh(bulbGeo, this.lampBulbMat, lampPositions.length);

      lampPositions.forEach((lp, idx) => {
        this.scratchPos.set(lp.x, 1.15, lp.z);
        this.scratchScale.set(1, 1, 1);
        this.scratchMatrix.compose(this.scratchPos, this.scratchQuat, this.scratchScale);
        postMesh.setMatrixAt(idx, this.scratchMatrix);

        this.scratchPos.set(lp.x, 2.35, lp.z);
        this.scratchMatrix.compose(this.scratchPos, this.scratchQuat, this.scratchScale);
        bulbMesh.setMatrixAt(idx, this.scratchMatrix);
      });

      postMesh.instanceMatrix.needsUpdate = true;
      bulbMesh.instanceMatrix.needsUpdate = true;
      this.envGroup.add(postMesh);
      this.envGroup.add(bulbMesh);
    }

    void radius;
  }

  public setCityLayout(layout: CityLayout): void {
    this.clearGroup(this.cityGroup);
    this.pickableBuckets = [];
    this.buildingBuckets.clear();
    this.districtLabels = [];
    this.districtBorders.clear();
    this.highlightedDistrict = null;

    this.layout = layout;
    this.hoveredIndex = -1;
    this.selectedIndex = -1;
    this.selectionRing.visible = false;
    this.selectionEdges.visible = false;
    this.hoverRing.visible = false;

    this.buildCoastalScenery(layout);

    const { buildings, districts } = layout;

    // 1. Stone architectural district plazas
    if (districts.length > 0) {
      const padGeo = new THREE.BoxGeometry(1, 0.24, 1);
      const padMesh = new THREE.InstancedMesh(padGeo, this.concreteMat, districts.length);
      padMesh.receiveShadow = true;

      districts.forEach((d, idx) => {
        this.scratchPos.set(d.x, 0.12, d.z);
        this.scratchScale.set(d.width, 1, d.depth);
        this.scratchMatrix.compose(this.scratchPos, this.scratchQuat, this.scratchScale);
        padMesh.setMatrixAt(idx, this.scratchMatrix);

        const baseColor = new THREE.Color(d.accentHex);
        const borderGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(d.width, 0.26, d.depth));
        const borderMat = new THREE.LineBasicMaterial({
          color: baseColor.clone(),
          transparent: true,
          opacity: 0.34,
        });
        const border = new THREE.LineSegments(borderGeo, borderMat);
        border.position.set(d.x, 0.14, d.z);
        this.districtBorders.set(d.name, { line: border, baseColor });
        this.cityGroup.add(border);

        const sprite = this.createDistrictLabelSprite(d.name);
        sprite.position.set(d.x, 1.05, d.z + d.depth / 2 + 1.35);
        this.districtLabels.push(sprite);
        this.cityGroup.add(sprite);
      });

      padMesh.instanceMatrix.needsUpdate = true;
      this.cityGroup.add(padMesh);
    }

    // 2. Real Photorealistic Multi-Archetype Skyscrapers (casting real soft shadows!)
    if (buildings.length > 0) {
      const rectByMat = new Map<FacadeMaterialKind, PlacedBuilding[]>();
      const setbackByMat = new Map<FacadeMaterialKind, PlacedBuilding[]>();
      const chamferedByMat = new Map<FacadeMaterialKind, PlacedBuilding[]>();
      const slopedCrowns: PlacedBuilding[] = [];
      const pavilions: PlacedBuilding[] = [];
      const tallPodiums: PlacedBuilding[] = [];
      const mechanicalPenthouses: PlacedBuilding[] = [];
      const supertallSpireBuildings: PlacedBuilding[] = [];

      for (const b of buildings) {
        if (b.archetype === 'chamfered') {
          const list = chamferedByMat.get(b.materialKind) ?? [];
          list.push(b);
          chamferedByMat.set(b.materialKind, list);
        } else {
          const list = rectByMat.get(b.materialKind) ?? [];
          list.push(b);
          rectByMat.set(b.materialKind, list);
          if (b.archetype === 'setback') {
            const sList = setbackByMat.get(b.materialKind) ?? [];
            sList.push(b);
            setbackByMat.set(b.materialKind, sList);
          }
        }

        if (b.archetype === 'sloped-crown') slopedCrowns.push(b);
        if (b.archetype === 'pavilion') pavilions.push(b);
        if (b.height >= 10) tallPodiums.push(b);
        if (b.height >= 8 && b.archetype !== 'sloped-crown' && b.archetype !== 'pavilion') {
          mechanicalPenthouses.push(b);
        }
        if (b.height >= 16 || b.file.recentActivity >= 0.78) {
          supertallSpireBuildings.push(b);
        }
      }

      const registerInstance = (
        bIndex: number,
        mesh: THREE.InstancedMesh,
        instanceIdx: number
      ) => {
        const arr = this.buildingBuckets.get(bIndex) ?? [];
        arr.push({ mesh, instanceIdx });
        this.buildingBuckets.set(bIndex, arr);
      };

      // A. Rectangular main shafts per real PBR facade
      rectByMat.forEach((group, matKind) => {
        const sideMat = this.facadeMaterials.get(matKind)!;
        const geo = new THREE.BoxGeometry(1, 1, 1);
        const materials = [sideMat, sideMat, this.roofMat, this.roofMat, sideMat, sideMat];
        const mesh = new THREE.InstancedMesh(geo, materials, group.length);
        mesh.castShadow = true;
        mesh.receiveShadow = true;

        group.forEach((b, i) => {
          const shaftH = b.archetype === 'setback' ? b.height * 0.76 : b.height;
          this.scratchPos.set(b.x, 0.24 + shaftH / 2, b.z);
          this.scratchScale.set(b.width, shaftH, b.depth);
          this.scratchMatrix.compose(this.scratchPos, this.scratchQuat, this.scratchScale);
          mesh.setMatrixAt(i, this.scratchMatrix);
          registerInstance(b.index, mesh, i);
        });

        mesh.instanceMatrix.needsUpdate = true;
        this.pickableBuckets.push({ mesh, buildings: group });
        this.cityGroup.add(mesh);
      });

      // B. Stepped upper architectural setback tiers
      setbackByMat.forEach((group, matKind) => {
        const sideMat = this.facadeMaterials.get(matKind)!;
        const geo = new THREE.BoxGeometry(1, 1, 1);
        const materials = [sideMat, sideMat, this.roofMat, this.roofMat, sideMat, sideMat];
        const mesh = new THREE.InstancedMesh(geo, materials, group.length);
        mesh.castShadow = true;
        mesh.receiveShadow = true;

        group.forEach((b, i) => {
          const lowerH = b.height * 0.76;
          const upperH = b.height - lowerH;
          this.scratchPos.set(b.x, 0.24 + lowerH + upperH / 2, b.z);
          this.scratchScale.set(b.width * 0.74, upperH, b.depth * 0.74);
          this.scratchMatrix.compose(this.scratchPos, this.scratchQuat, this.scratchScale);
          mesh.setMatrixAt(i, this.scratchMatrix);
          registerInstance(b.index, mesh, i);
        });

        mesh.instanceMatrix.needsUpdate = true;
        this.pickableBuckets.push({ mesh, buildings: group });
        this.cityGroup.add(mesh);
      });

      // C. Octagonal / Chamfered Landmark Towers
      chamferedByMat.forEach((group, matKind) => {
        const sideMat = this.facadeMaterials.get(matKind)!;
        const geo = new THREE.CylinderGeometry(0.55, 0.58, 1, 8, 1, false);
        const materials = [sideMat, this.roofMat, this.roofMat];
        const mesh = new THREE.InstancedMesh(geo, materials, group.length);
        mesh.castShadow = true;
        mesh.receiveShadow = true;

        group.forEach((b, i) => {
          this.scratchPos.set(b.x, 0.24 + b.height / 2, b.z);
          this.scratchScale.set(b.width, b.height, b.depth);
          this.scratchMatrix.compose(this.scratchPos, this.scratchQuat, this.scratchScale);
          mesh.setMatrixAt(i, this.scratchMatrix);
          registerInstance(b.index, mesh, i);
        });

        mesh.instanceMatrix.needsUpdate = true;
        this.pickableBuckets.push({ mesh, buildings: group });
        this.cityGroup.add(mesh);
      });

      // D. Sloped-Crown Modernist Roof Wedges
      if (slopedCrowns.length > 0) {
        const wedgeGeo = createSlopedRoofGeometry();
        const wedgeMat = new THREE.MeshStandardMaterial({
          color: 0x4b5868,
          roughness: 0.36,
          metalness: 0.62,
        });
        const wedgeMesh = new THREE.InstancedMesh(wedgeGeo, wedgeMat, slopedCrowns.length);
        wedgeMesh.castShadow = true;
        slopedCrowns.forEach((b, i) => {
          const crownH = Math.min(3.2, b.height * 0.16);
          this.scratchPos.set(b.x, 0.24 + b.height, b.z);
          this.scratchScale.set(b.width * 0.96, crownH, b.depth * 0.96);
          this.scratchMatrix.compose(this.scratchPos, this.scratchQuat, this.scratchScale);
          wedgeMesh.setMatrixAt(i, this.scratchMatrix);
        });
        wedgeMesh.instanceMatrix.needsUpdate = true;
        this.cityGroup.add(wedgeMesh);
      }

      // E. Granite Lobby Podiums
      if (tallPodiums.length > 0) {
        const podGeo = new THREE.BoxGeometry(1, 1, 1);
        const podMesh = new THREE.InstancedMesh(podGeo, this.concreteMat, tallPodiums.length);
        podMesh.castShadow = true;
        podMesh.receiveShadow = true;
        tallPodiums.forEach((b, i) => {
          const podH = Math.min(2.2, b.height * 0.12);
          this.scratchPos.set(b.x, 0.24 + podH / 2, b.z);
          this.scratchScale.set(b.width * 1.13, podH, b.depth * 1.13);
          this.scratchMatrix.compose(this.scratchPos, this.scratchQuat, this.scratchScale);
          podMesh.setMatrixAt(i, this.scratchMatrix);
        });
        podMesh.instanceMatrix.needsUpdate = true;
        this.cityGroup.add(podMesh);
      }

      // F. Rooftop Mechanical Penthouses
      if (mechanicalPenthouses.length > 0) {
        const mechGeo = new THREE.BoxGeometry(1, 1, 1);
        const mechMesh = new THREE.InstancedMesh(mechGeo, this.roofMat, mechanicalPenthouses.length);
        mechanicalPenthouses.forEach((b, i) => {
          const mh = Math.max(0.45, Math.min(1.2, b.height * 0.05));
          const sf = b.archetype === 'setback' ? 0.46 : 0.54;
          this.scratchPos.set(b.x, 0.24 + b.height + mh / 2, b.z);
          this.scratchScale.set(b.width * sf, mh, b.depth * sf);
          this.scratchMatrix.compose(this.scratchPos, this.scratchQuat, this.scratchScale);
          mechMesh.setMatrixAt(i, this.scratchMatrix);
        });
        mechMesh.instanceMatrix.needsUpdate = true;
        this.cityGroup.add(mechMesh);
      }

      // G. Planted Green Rooftop Gardens on low-rise pavilions
      if (pavilions.length > 0) {
        const gardenGeo = new THREE.BoxGeometry(1, 0.24, 1);
        const gardenMesh = new THREE.InstancedMesh(gardenGeo, this.grassMat, pavilions.length);
        pavilions.forEach((b, i) => {
          this.scratchPos.set(b.x, 0.24 + b.height + 0.12, b.z);
          this.scratchScale.set(b.width * 0.8, 1, b.depth * 0.8);
          this.scratchMatrix.compose(this.scratchPos, this.scratchQuat, this.scratchScale);
          gardenMesh.setMatrixAt(i, this.scratchMatrix);
        });
        gardenMesh.instanceMatrix.needsUpdate = true;
        this.cityGroup.add(gardenMesh);
      }

      // H. Architectural Steel Spires + Subtle Red Aviation Beacons on Supertalls
      if (supertallSpireBuildings.length > 0) {
        const spireGeo = new THREE.CylinderGeometry(0.028, 0.075, 1, 6);
        const spireMat = new THREE.MeshStandardMaterial({
          color: 0xcbd5e1,
          roughness: 0.35,
          metalness: 0.85,
        });
        const spireMesh = new THREE.InstancedMesh(
          spireGeo,
          spireMat,
          supertallSpireBuildings.length
        );
        const tipGeo = new THREE.SphereGeometry(0.14, 6, 6);
        const tipMesh = new THREE.InstancedMesh(
          tipGeo,
          this.aviationLightMat,
          supertallSpireBuildings.length
        );

        supertallSpireBuildings.forEach((b, i) => {
          const spireH = 2.0 + b.file.recentActivity * 3.2;
          const roofBase =
            b.archetype === 'sloped-crown'
              ? b.height + Math.min(3.2, b.height * 0.16)
              : b.height + 0.65;
          this.scratchPos.set(b.x, 0.24 + roofBase + spireH / 2, b.z);
          this.scratchScale.set(1, spireH, 1);
          this.scratchMatrix.compose(this.scratchPos, this.scratchQuat, this.scratchScale);
          spireMesh.setMatrixAt(i, this.scratchMatrix);

          this.scratchPos.set(b.x, 0.24 + roofBase + spireH + 0.1, b.z);
          this.scratchScale.set(1, 1, 1);
          this.scratchMatrix.compose(this.scratchPos, this.scratchQuat, this.scratchScale);
          tipMesh.setMatrixAt(i, this.scratchMatrix);
        });

        spireMesh.instanceMatrix.needsUpdate = true;
        tipMesh.instanceMatrix.needsUpdate = true;
        this.cityGroup.add(spireMesh);
        this.cityGroup.add(tipMesh);
      }

      this.applyBuildingColors();
    }

    this.setPreset('harbor', false);
  }

  public highlightDistrict(districtName: string | null): void {
    if (this.highlightedDistrict === districtName) return;
    this.highlightedDistrict = districtName;
    const warmWhite = new THREE.Color(0xf8fafc);
    this.districtBorders.forEach(({ line, baseColor }, name) => {
      const mat = line.material as THREE.LineBasicMaterial;
      if (districtName && name === districtName) {
        mat.opacity = 0.92;
        mat.color.copy(baseColor).lerp(warmWhite, 0.35);
      } else {
        mat.opacity = 0.34;
        mat.color.copy(baseColor);
      }
    });
  }

  public setFilters(language: string | null, minHeat: number): void {
    this.activeLanguageFilter = language;
    this.minHeatFilter = minHeat;
    this.applyBuildingColors();
  }

  private applyBuildingColors(): void {
    if (!this.layout) return;

    const { buildings } = this.layout;
    const neutral = new THREE.Color(0xffffff);
    const dimColor = new THREE.Color(0x4a5362);
    const warmHero = new THREE.Color(0xfff4e0);
    const touchedMeshes = new Set<THREE.InstancedMesh>();

    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i];
      const matchesLang =
        !this.activeLanguageFilter || b.file.language === this.activeLanguageFilter;
      const matchesHeat = b.file.recentActivity >= this.minHeatFilter;
      const active = matchesLang && matchesHeat;

      if (active) {
        this.scratchColor.copy(neutral);
        if (i === this.selectedIndex) {
          this.scratchColor.copy(warmHero).multiplyScalar(1.32);
        } else if (this.selectedIndex !== -1) {
          this.scratchColor.multiplyScalar(0.5);
        }
      } else {
        this.scratchColor.copy(dimColor);
      }

      const refs = this.buildingBuckets.get(i);
      if (refs) {
        for (const ref of refs) {
          ref.mesh.setColorAt(ref.instanceIdx, this.scratchColor);
          touchedMeshes.add(ref.mesh);
        }
      }
    }

    touchedMeshes.forEach((m) => {
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    });

    const labelOpacity = this.selectedIndex !== -1 ? 0.16 : 0.84;
    for (const sprite of this.districtLabels) {
      sprite.material.opacity = labelOpacity;
    }
  }

  public selectBuildingById(id: string | null, fly = true): void {
    if (!this.layout) return;
    if (!id) {
      this.selectedIndex = -1;
      this.selectionRing.visible = false;
      this.selectionEdges.visible = false;
      this.applyBuildingColors();
      return;
    }

    const idx = this.layout.buildings.findIndex((b) => b.file.id === id);
    if (idx === -1) return;

    this.selectedIndex = idx;
    const b = this.layout.buildings[idx];
    this.positionRing(this.selectionRing, b, 0.3);
    this.positionSelectionEdges(b);
    this.applyBuildingColors();

    if (fly) {
      this.flyToBuilding(b);
    }
  }

  private positionSelectionEdges(b: PlacedBuilding): void {
    this.selectionEdges.position.set(b.x, 0.24 + b.height / 2, b.z);
    this.selectionEdges.scale.set(b.width * 1.07, b.height + 0.4, b.depth * 1.07);
    this.selectionEdges.visible = true;
  }

  public flyToBuilding(b: PlacedBuilding): void {
    const spireBonus = b.height >= 16 ? 4.0 : 1.0;
    const totalH = b.height + spireBonus;
    const targetY = Math.max(3, totalH * 0.5);
    const dist = Math.max(22, Math.min(62, totalH * 1.58 + 16));

    const currentAngle = Math.atan2(
      this.camera.position.z - b.z,
      this.camera.position.x - b.x
    );
    let bestAngle = currentAngle;
    let bestScore = Infinity;

    if (this.layout) {
      const buildings = this.layout.buildings;
      for (let step = 0; step < 8; step++) {
        const angle = (step * Math.PI) / 4 + Math.PI / 8;
        const dirX = Math.cos(angle);
        const dirZ = Math.sin(angle);
        let occlusion = 0;

        for (let i = 0; i < buildings.length; i++) {
          const other = buildings[i];
          if (other.index === b.index) continue;
          const dx = other.x - b.x;
          const dz = other.z - b.z;
          const proj = dx * dirX + dz * dirZ;
          if (proj <= 0.5 || proj > dist * 1.15) continue;
          const perp = Math.abs(-dx * dirZ + dz * dirX);
          if (perp < other.width * 1.35 + 1.8) {
            occlusion += (other.height / Math.max(4, b.height)) * (1.2 - proj / (dist * 1.3));
          }
        }

        const angleDiff = Math.abs(
          Math.atan2(Math.sin(angle - currentAngle), Math.cos(angle - currentAngle))
        );
        const score = occlusion * 3.0 + angleDiff * 0.35;
        if (score < bestScore) {
          bestScore = score;
          bestAngle = angle;
        }
      }
    }

    const baseTarget = new THREE.Vector3(b.x, targetY, b.z);
    const basePos = new THREE.Vector3(
      b.x + Math.cos(bestAngle) * dist,
      Math.max(13, totalH * 0.82 + dist * 0.38),
      b.z + Math.sin(bestAngle) * dist
    );

    const viewDir = new THREE.Vector3().subVectors(baseTarget, basePos).normalize();
    const rightVec = new THREE.Vector3().crossVectors(viewDir, this.upVec).normalize();
    const drawerOffset = dist * 0.16;
    baseTarget.addScaledVector(rightVec, drawerOffset);
    basePos.addScaledVector(rightVec, drawerOffset);

    this.startFlyAnimation(basePos, baseTarget, 860);
  }

  public flyToDistrict(d: PlacedDistrict): void {
    const span = Math.max(d.width, d.depth);
    const cityMaxH = this.layout?.bounds.maxHeight ?? 24;
    const dist = Math.max(28, span * 1.65, d.maxHeight * 1.55);

    const len = Math.hypot(d.x, d.z);
    const dirX = len > 2 ? d.x / len : 0.7;
    const dirZ = len > 2 ? d.z / len : 0.71;

    const endTarget = new THREE.Vector3(d.x, Math.max(3, d.maxHeight * 0.34), d.z);
    const camY = Math.max(d.maxHeight * 1.45 + 14, Math.min(cityMaxH + 18, dist * 0.9));
    const endPos = new THREE.Vector3(
      d.x + dirX * dist * 0.92,
      camY,
      d.z + dirZ * dist * 0.92
    );
    this.startFlyAnimation(endPos, endTarget, 900);
  }

  public setPreset(preset: CameraPreset, animate = true): void {
    const radius = this.layout?.bounds.radius ?? 45;
    const maxH = this.layout?.bounds.maxHeight ?? 24;
    const fitDist = Math.max(radius * 1.24, maxH * 1.72);
    let endPos: THREE.Vector3;
    const endTarget = new THREE.Vector3(0, Math.min(11, maxH * 0.25), 0);

    switch (preset) {
      case 'harbor':
        // Hero postcard shot across the reflective harbor water showing skyline + bridge + mountains!
        endPos = new THREE.Vector3(radius * 1.32, Math.max(12, maxH * 0.36), radius * 1.52);
        endTarget.set(-3, Math.min(14, maxH * 0.36), -6);
        break;
      case 'aerial':
        endPos = new THREE.Vector3(fitDist * 1.32, fitDist * 1.1, fitDist * 1.32);
        break;
      case 'street':
        endPos = new THREE.Vector3(radius * 0.88, Math.max(9, maxH * 0.32), radius * 0.98);
        endTarget.set(0, Math.min(13, maxH * 0.34), 0);
        break;
      case 'top':
        endPos = new THREE.Vector3(0, Math.max(radius * 2.25, maxH * 2.65), 0.01);
        endTarget.set(0, 0, 0);
        break;
      case 'overview':
      default:
        endPos = new THREE.Vector3(fitDist * 1.06, fitDist * 0.72, fitDist * 1.18);
        break;
    }

    if (animate) {
      this.startFlyAnimation(endPos, endTarget, 920);
    } else {
      this.flyAnim = null;
      this.camera.position.copy(endPos);
      this.controls.target.copy(endTarget);
      this.controls.update();
    }
  }

  private startFlyAnimation(
    endPos: THREE.Vector3,
    endTarget: THREE.Vector3,
    durationMs: number
  ): void {
    this.flyAnim = {
      startPos: this.camera.position.clone(),
      endPos,
      startTarget: this.controls.target.clone(),
      endTarget,
      startTime: performance.now(),
      durationMs,
    };
  }

  private positionRing(ring: THREE.Mesh, b: PlacedBuilding, y: number): void {
    const scale = Math.max(b.width, b.depth) * 1.18;
    ring.position.set(b.x, y, b.z);
    ring.scale.set(scale, 1, scale);
    ring.visible = true;
  }

  private clearGroup(group: THREE.Group): void {
    const shared = new Set<THREE.Material>([
      this.asphaltMat,
      this.concreteMat,
      this.grassMat,
      this.roofMat,
      this.lampBulbMat,
      this.aviationLightMat,
      ...this.facadeMaterials.values(),
    ]);

    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
      if (child instanceof THREE.Mesh || child instanceof THREE.LineSegments) {
        child.geometry.dispose();
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        for (const m of mats) {
          if (!shared.has(m)) m.dispose();
        }
      } else if (child instanceof THREE.Sprite) {
        child.material.map?.dispose();
        child.material.dispose();
      } else if (child instanceof THREE.Group) {
        this.clearGroup(child);
      }
    }
  }

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointermove', this.onPointerMove);
    dom.addEventListener('pointerdown', this.onPointerDown);
    dom.addEventListener('pointerup', this.onPointerUp);
    dom.addEventListener('pointerleave', this.onPointerLeave);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
  }

  private onPointerMove = (e: PointerEvent): void => {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.pointerScreen.x = e.clientX;
    this.pointerScreen.y = e.clientY;
    this.pointerMoved = true;
  };

  private onPointerDown = (e: PointerEvent): void => {
    this.pointerDownPos.x = e.clientX;
    this.pointerDownPos.y = e.clientY;
  };

  private onPointerUp = (e: PointerEvent): void => {
    const dist = Math.hypot(
      e.clientX - this.pointerDownPos.x,
      e.clientY - this.pointerDownPos.y
    );
    if (dist > 6) return;

    const hitBuilding = this.pickBuilding();
    if (hitBuilding) {
      this.selectedIndex = hitBuilding.index;
      this.positionRing(this.selectionRing, hitBuilding, 0.3);
      this.positionSelectionEdges(hitBuilding);
      this.applyBuildingColors();
      this.flyToBuilding(hitBuilding);
      this.callbacks.onSelect(hitBuilding);
    } else if (e.button === 0) {
      this.selectedIndex = -1;
      this.selectionRing.visible = false;
      this.selectionEdges.visible = false;
      this.applyBuildingColors();
      this.callbacks.onSelect(null);
    }
  };

  private onPointerLeave = (): void => {
    this.pointerNdc.set(-10, -10);
    if (this.hoveredIndex !== -1) {
      this.hoveredIndex = -1;
      this.hoverRing.visible = false;
      this.renderer.domElement.style.cursor = 'grab';
      this.callbacks.onHover({ building: null, screenX: 0, screenY: 0 });
    }
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.isContentEditable)
    ) {
      return;
    }
    const key = e.key.toLowerCase();
    if (
      ['w', 'a', 's', 'd', 'q', 'e', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(
        key
      )
    ) {
      this.keysPressed.add(key);
      this.flyAnim = null;
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keysPressed.delete(e.key.toLowerCase());
  };

  private onVisibilityChange = (): void => {
    this.isHidden = document.hidden;
    if (!this.isHidden && !this.disposed && this.rafId === null) {
      this.lastFrameTime = performance.now();
      this.animate();
    }
  };

  private pickBuilding(): PlacedBuilding | null {
    if (this.pickableBuckets.length === 0) return null;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);

    let closestDist = Infinity;
    let closestBuilding: PlacedBuilding | null = null;

    for (const bucket of this.pickableBuckets) {
      const hits = this.raycaster.intersectObject(bucket.mesh, false);
      if (hits.length > 0 && hits[0].instanceId !== undefined && hits[0].distance < closestDist) {
        closestDist = hits[0].distance;
        closestBuilding = bucket.buildings[hits[0].instanceId] ?? null;
      }
    }
    return closestBuilding;
  }

  private handleResize(): void {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private updateKeyboardFlight(dt: number): void {
    if (this.keysPressed.size === 0) return;

    const speed = 42 * dt;
    this.camera.getWorldDirection(this.scratchForward);
    this.scratchForward.y = 0;
    if (this.scratchForward.lengthSq() > 0.0001) {
      this.scratchForward.normalize();
    }
    this.scratchRight.crossVectors(this.scratchForward, this.upVec).normalize();

    const move = this.scratchPos.set(0, 0, 0);
    if (this.keysPressed.has('w') || this.keysPressed.has('arrowup')) {
      move.addScaledVector(this.scratchForward, speed);
    }
    if (this.keysPressed.has('s') || this.keysPressed.has('arrowdown')) {
      move.addScaledVector(this.scratchForward, -speed);
    }
    if (this.keysPressed.has('d') || this.keysPressed.has('arrowright')) {
      move.addScaledVector(this.scratchRight, speed);
    }
    if (this.keysPressed.has('a') || this.keysPressed.has('arrowleft')) {
      move.addScaledVector(this.scratchRight, -speed);
    }
    if (this.keysPressed.has('e')) {
      move.y += speed * 0.75;
    }
    if (this.keysPressed.has('q')) {
      move.y -= speed * 0.75;
    }

    if (this.camera.position.y + move.y < 3) {
      move.y = Math.max(0, move.y);
    }

    this.camera.position.add(move);
    this.controls.target.add(move);
  }

  private animate = (): void => {
    if (this.disposed || this.isHidden) {
      this.rafId = null;
      return;
    }

    this.rafId = requestAnimationFrame(this.animate);

    const now = performance.now();
    const dt = Math.min(0.05, (now - this.lastFrameTime) / 1000);
    this.lastFrameTime = now;

    if (this.flyAnim) {
      const t = Math.min(1, (now - this.flyAnim.startTime) / this.flyAnim.durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      this.camera.position.lerpVectors(this.flyAnim.startPos, this.flyAnim.endPos, eased);
      this.controls.target.lerpVectors(this.flyAnim.startTarget, this.flyAnim.endTarget, eased);
      if (t >= 1) {
        this.flyAnim = null;
      }
    }

    this.updateKeyboardFlight(dt);

    // Animate real reflective harbor water waves
    this.water.material.uniforms['time'].value += dt * 0.42;

    // Animate harbor ferries gliding across the bay
    for (const f of this.ferries) {
      f.angle += f.speed * dt;
      const nx = Math.cos(f.angle) * f.orbitRadius;
      const nz = Math.sin(f.angle) * f.orbitRadius;
      f.group.position.x = nx;
      f.group.position.z = nz;
      const tangentAngle = f.angle + (f.speed > 0 ? Math.PI / 2 : -Math.PI / 2);
      f.group.rotation.y = -tangentAngle + Math.PI / 2;
    }

    // Animate bridge traffic
    for (const c of this.bridgeCars) {
      c.zOffset += c.speed * dt;
      if (c.zOffset < this.bridgeEndZ) c.zOffset = this.bridgeStartZ;
      else if (c.zOffset > this.bridgeStartZ) c.zOffset = this.bridgeEndZ;
      c.mesh.position.z = c.zOffset;
    }

    // Gentle pulse on red aviation obstruction lights
    const pulse = 0.65 + 0.35 * Math.sin(now * 0.003);
    this.aviationLightMat.color.setRGB(1.0 * pulse, 0.25 * pulse, 0.25 * pulse);

    if (this.pointerMoved && this.layout) {
      this.pointerMoved = false;
      const hit = this.pickBuilding();
      const hitIdx = hit ? hit.index : -1;
      if (hitIdx !== this.hoveredIndex) {
        this.hoveredIndex = hitIdx;
        if (hit) {
          this.positionRing(this.hoverRing, hit, 0.28);
          this.renderer.domElement.style.cursor = 'pointer';
          this.callbacks.onHover({
            building: hit,
            screenX: this.pointerScreen.x,
            screenY: this.pointerScreen.y,
          });
        } else {
          this.hoverRing.visible = false;
          this.renderer.domElement.style.cursor = 'grab';
          this.callbacks.onHover({ building: null, screenX: 0, screenY: 0 });
        }
      } else if (hit) {
        this.callbacks.onHover({
          building: hit,
          screenX: this.pointerScreen.x,
          screenY: this.pointerScreen.y,
        });
      }
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);

    this.frameCount++;
    if (now - this.lastFpsTime >= 500) {
      const fps = Math.round((this.frameCount * 1000) / (now - this.lastFpsTime));
      this.callbacks.onFpsUpdate(fps);
      this.frameCount = 0;
      this.lastFpsTime = now;
    }
  };

  public dispose(): void {
    this.disposed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.resizeObserver.disconnect();
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointermove', this.onPointerMove);
    dom.removeEventListener('pointerdown', this.onPointerDown);
    dom.removeEventListener('pointerup', this.onPointerUp);
    dom.removeEventListener('pointerleave', this.onPointerLeave);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);

    this.clearGroup(this.cityGroup);
    this.clearGroup(this.envGroup);
    this.loadedTextures.forEach((t) => t.dispose());
    this.hdriTextures.forEach((t) => t.dispose());
    this.hdriEnvs.forEach((t) => t.dispose());
    this.facadeMaterials.forEach((m) => m.dispose());
    this.asphaltMat.dispose();
    this.concreteMat.dispose();
    this.grassMat.dispose();
    this.roofMat.dispose();
    this.lampBulbMat.dispose();
    this.aviationLightMat.dispose();
    this.water.geometry.dispose();
    this.mountainMesh.geometry.dispose();
    (this.mountainMesh.material as THREE.Material).dispose();
    this.selectionEdges.geometry.dispose();
    (this.selectionEdges.material as THREE.Material).dispose();
    this.pmremGenerator.dispose();
    this.controls.dispose();
    this.renderer.dispose();
    if (dom.parentElement) {
      dom.parentElement.removeChild(dom);
    }
  }
}
