import { getLanguageColor } from '../data/languages';
import type {
  CityLayout,
  CityScanResult,
  FacadeMaterialKind,
  FileNode,
  PlacedBuilding,
  PlacedDistrict,
  TowerArchetype,
} from '../types/city';

const BUILDING_PITCH = 3.85;
const DISTRICT_PADDING = 2.9;
const AVENUE_GAP = 6.8;

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function resolveFacadeMaterial(language: string): FacadeMaterialKind {
  switch (language) {
    case 'TypeScript':
    case 'Go':
    case 'C':
      return 'glass-blue';
    case 'Rust':
    case 'Swift':
    case 'HTML':
      return 'bronze';
    case 'Python':
    case 'TSX':
    case 'Shell':
      return 'steel';
    case 'Markdown':
    case 'JSON':
    case 'YAML':
    case 'Other':
      return 'limestone';
    case 'CSS':
    case 'Shader':
    case 'SQL':
      return 'obsidian';
    case 'JavaScript':
    case 'JSX':
    default:
      return 'modern';
  }
}

export function getMaterialDisplayName(kind: FacadeMaterialKind): string {
  switch (kind) {
    case 'glass-blue':
      return 'Curtain-Wall Glass';
    case 'bronze':
      return 'Anodized Bronze';
    case 'steel':
      return 'Charcoal Steel & Glass';
    case 'limestone':
      return 'Manhattan Limestone';
    case 'obsidian':
      return 'Smoked Obsidian';
    case 'modern':
      return 'Modernist Glazing';
  }
}

export function getArchetypeDisplayName(archetype: TowerArchetype): string {
  switch (archetype) {
    case 'setback':
      return 'Tiered Setback Tower';
    case 'chamfered':
      return 'Octagonal Landmark';
    case 'sloped-crown':
      return 'Sloped-Crown High-Rise';
    case 'highrise':
      return 'Commercial Tower';
    case 'pavilion':
      return 'Courtyard Pavilion';
  }
}

function computeBuildingHeight(loc: number): number {
  const safe = Math.max(1, loc);
  const raw = Math.pow(safe, 0.56) * 0.94;
  return Math.max(2.0, Math.min(44, Number(raw.toFixed(2))));
}

function computeBuildingFootprint(loc: number, hash: number): { width: number; depth: number } {
  const normalized = Math.min(1, Math.log10(Math.max(10, loc)) / 3.2);
  const base = 2.05 + normalized * 0.78;
  const variant = hash % 5;
  let ratioX = 1.0;
  let ratioZ = 1.0;
  if (variant === 1) {
    ratioX = 1.15;
    ratioZ = 0.86;
  } else if (variant === 2) {
    ratioX = 0.86;
    ratioZ = 1.15;
  } else if (variant === 3) {
    ratioX = 1.09;
    ratioZ = 0.93;
  } else if (variant === 4) {
    ratioX = 0.92;
    ratioZ = 1.09;
  }

  return {
    width: Number((base * ratioX).toFixed(2)),
    depth: Number((base * ratioZ).toFixed(2)),
  };
}

function pickArchetype(height: number, hash: number): TowerArchetype {
  if (height < 6.8) return 'pavilion';
  if (height >= 20) {
    const r = hash % 4;
    if (r === 0) return 'chamfered';
    if (r === 1) return 'sloped-crown';
    return 'setback';
  }
  if (height >= 12) {
    const r = hash % 3;
    if (r === 0) return 'setback';
    if (r === 1) return 'sloped-crown';
    return 'highrise';
  }
  return 'highrise';
}

function centerOutwardCoords(cols: number, rows: number): Array<{ col: number; row: number }> {
  const cx = (cols - 1) / 2;
  const cz = (rows - 1) / 2;
  const cells: Array<{ col: number; row: number; dist: number }> = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const dx = c - cx;
      const dz = r - cz;
      cells.push({ col: c, row: r, dist: dx * dx + dz * dz });
    }
  }
  cells.sort((a, b) => a.dist - b.dist);
  return cells.map(({ col, row }) => ({ col, row }));
}

export function buildCityLayout(scan: CityScanResult): CityLayout {
  const byDistrict = new Map<string, FileNode[]>();
  for (const file of scan.files) {
    const list = byDistrict.get(file.district) ?? [];
    list.push(file);
    byDistrict.set(file.district, list);
  }

  const districtBlocks = scan.districts
    .map((summary) => {
      const files = [...(byDistrict.get(summary.name) ?? [])].sort((a, b) => b.loc - a.loc);
      const count = files.length;
      const cols = Math.max(1, Math.ceil(Math.sqrt(count * 1.15)));
      const rows = Math.max(1, Math.ceil(count / cols));
      const width = cols * BUILDING_PITCH + DISTRICT_PADDING * 2;
      const depth = rows * BUILDING_PITCH + DISTRICT_PADDING * 2;
      return { summary, files, cols, rows, width, depth };
    })
    .filter((b) => b.files.length > 0);

  if (districtBlocks.length === 0) {
    return {
      buildings: [],
      districts: [],
      bounds: {
        minX: -20,
        maxX: 20,
        minZ: -20,
        maxZ: 20,
        radius: 28,
        maxHeight: 16,
        centerX: 0,
        centerZ: 0,
      },
    };
  }

  const totalArea = districtBlocks.reduce(
    (sum, b) => sum + (b.width + AVENUE_GAP) * (b.depth + AVENUE_GAP),
    0
  );
  const targetRowWidth = Math.max(
    districtBlocks[0].width + AVENUE_GAP,
    Math.sqrt(totalArea) * 1.18
  );

  interface PlacedBlock {
    block: (typeof districtBlocks)[number];
    x: number;
    z: number;
  }

  const placedBlocks: PlacedBlock[] = [];
  let cursorX = 0;
  let cursorZ = 0;
  let rowHeight = 0;

  for (const block of districtBlocks) {
    if (cursorX > 0 && cursorX + block.width > targetRowWidth) {
      cursorX = 0;
      cursorZ += rowHeight + AVENUE_GAP;
      rowHeight = 0;
    }
    placedBlocks.push({ block, x: cursorX, z: cursorZ });
    cursorX += block.width + AVENUE_GAP;
    rowHeight = Math.max(rowHeight, block.depth);
  }

  let rawMinX = Infinity;
  let rawMaxX = -Infinity;
  let rawMinZ = Infinity;
  let rawMaxZ = -Infinity;

  for (const pb of placedBlocks) {
    rawMinX = Math.min(rawMinX, pb.x);
    rawMaxX = Math.max(rawMaxX, pb.x + pb.block.width);
    rawMinZ = Math.min(rawMinZ, pb.z);
    rawMaxZ = Math.max(rawMaxZ, pb.z + pb.block.depth);
  }

  const offsetX = -(rawMinX + rawMaxX) / 2;
  const offsetZ = -(rawMinZ + rawMaxZ) / 2;

  const districts: PlacedDistrict[] = [];
  const buildings: PlacedBuilding[] = [];
  let buildingIdx = 0;

  placedBlocks.forEach((pb, districtIndex) => {
    const dx = pb.x + offsetX;
    const dz = pb.z + offsetZ;
    const centerX = dx + pb.block.width / 2;
    const centerZ = dz + pb.block.depth / 2;

    const slots = centerOutwardCoords(pb.block.cols, pb.block.rows);
    const gridOriginX = dx + DISTRICT_PADDING + BUILDING_PITCH / 2;
    const gridOriginZ = dz + DISTRICT_PADDING + BUILDING_PITCH / 2;

    let districtMaxHeight = 4;

    pb.block.files.forEach((file, i) => {
      const slot = slots[i];
      const bx = gridOriginX + slot.col * BUILDING_PITCH;
      const bz = gridOriginZ + slot.row * BUILDING_PITCH;
      const h = hashString(file.id);
      const { width: bw, depth: bd } = computeBuildingFootprint(file.loc, h);
      const height = computeBuildingHeight(file.loc);
      if (height > districtMaxHeight) districtMaxHeight = height;

      buildings.push({
        file,
        index: buildingIdx++,
        x: bx,
        z: bz,
        width: bw,
        depth: bd,
        height,
        colorHex: getLanguageColor(file.language),
        materialKind: resolveFacadeMaterial(file.language),
        archetype: pickArchetype(height, h),
        districtIndex,
      });
    });

    districts.push({
      name: pb.block.summary.name,
      index: districtIndex,
      x: centerX,
      z: centerZ,
      width: pb.block.width,
      depth: pb.block.depth,
      maxHeight: districtMaxHeight,
      accentHex: getLanguageColor(pb.block.summary.dominantLanguage),
      fileCount: pb.block.summary.fileCount,
      totalLoc: pb.block.summary.totalLoc,
      avgActivity: pb.block.summary.avgActivity,
    });
  });

  const minX = rawMinX + offsetX;
  const maxX = rawMaxX + offsetX;
  const minZ = rawMinZ + offsetZ;
  const maxZ = rawMaxZ + offsetZ;
  const halfW = (maxX - minX) / 2;
  const halfD = (maxZ - minZ) / 2;
  const radius = Math.max(24, Math.hypot(halfW, halfD));
  const maxHeight = buildings.reduce((m, b) => Math.max(m, b.height), 12);

  return {
    buildings,
    districts,
    bounds: {
      minX,
      maxX,
      minZ,
      maxZ,
      radius,
      maxHeight,
      centerX: 0,
      centerZ: 0,
    },
  };
}
