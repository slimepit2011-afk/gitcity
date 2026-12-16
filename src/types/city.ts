export interface CommitInfo {
  hash: string;
  author: string;
  date: string;
  relativeTime: string;
  message: string;
}

export interface FileNode {
  id: string;
  name: string;
  path: string;
  district: string;
  extension: string;
  language: string;
  loc: number;
  bytes: number;
  lastModifiedMs: number;
  commitCount: number;
  recentActivity: number;
  commits?: CommitInfo[];
  snippet?: string;
}

export interface DistrictSummary {
  name: string;
  fileCount: number;
  totalLoc: number;
  dominantLanguage: string;
  avgActivity: number;
}

export interface LanguageStat {
  language: string;
  color: string;
  fileCount: number;
  totalLoc: number;
}

export interface CityScanResult {
  repoName: string;
  repoPath: string;
  isDemo: boolean;
  isGitRepo: boolean;
  scannedAt: string;
  truncated: boolean;
  totalFiles: number;
  totalLoc: number;
  totalDistricts: number;
  files: FileNode[];
  districts: DistrictSummary[];
  languages: LanguageStat[];
}

export interface RepoEntry {
  name: string;
  path: string;
  isGitRepo: boolean;
  modifiedAt: string;
}

export type FacadeMaterialKind =
  | 'glass-blue'
  | 'bronze'
  | 'steel'
  | 'limestone'
  | 'obsidian'
  | 'modern';

export type TowerArchetype =
  | 'setback'
  | 'chamfered'
  | 'sloped-crown'
  | 'highrise'
  | 'pavilion';

export interface PlacedBuilding {
  file: FileNode;
  index: number;
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  colorHex: string;
  materialKind: FacadeMaterialKind;
  archetype: TowerArchetype;
  districtIndex: number;
}

export interface PlacedDistrict {
  name: string;
  index: number;
  x: number;
  z: number;
  width: number;
  depth: number;
  maxHeight: number;
  accentHex: string;
  fileCount: number;
  totalLoc: number;
  avgActivity: number;
}

export interface CityLayout {
  buildings: PlacedBuilding[];
  districts: PlacedDistrict[];
  bounds: {
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
    radius: number;
    maxHeight: number;
    centerX: number;
    centerZ: number;
  };
}

export type CameraPreset = 'overview' | 'harbor' | 'aerial' | 'street' | 'top';
export type CityTheme = 'golden' | 'dusk' | 'day';
