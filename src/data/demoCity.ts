import { getLanguageColor } from './languages';
import type { CityScanResult, CommitInfo, DistrictSummary, FileNode, LanguageStat } from '../types/city';

interface DemoDistrictBlueprint {
  name: string;
  files: Array<{
    name: string;
    ext: string;
    lang: string;
    loc: number;
    commits: number;
    heat: number;
  }>;
}

const DEMO_BLUEPRINTS: DemoDistrictBlueprint[] = [
  {
    name: 'src/engine',
    files: [
      { name: 'RenderPipeline.ts', ext: '.ts', lang: 'TypeScript', loc: 742, commits: 48, heat: 0.96 },
      { name: 'InstancedSkyline.ts', ext: '.ts', lang: 'TypeScript', loc: 618, commits: 39, heat: 0.92 },
      { name: 'CameraDirector.ts', ext: '.ts', lang: 'TypeScript', loc: 485, commits: 31, heat: 0.88 },
      { name: 'VolumetricFog.glsl', ext: '.glsl', lang: 'Shader', loc: 310, commits: 22, heat: 0.85 },
      { name: 'NeonBloomPass.glsl', ext: '.glsl', lang: 'Shader', loc: 268, commits: 19, heat: 0.79 },
      { name: 'SpatialHashGrid.ts', ext: '.ts', lang: 'TypeScript', loc: 412, commits: 27, heat: 0.68 },
      { name: 'FrustumCuller.ts', ext: '.ts', lang: 'TypeScript', loc: 294, commits: 15, heat: 0.54 },
      { name: 'ShadowCascade.ts', ext: '.ts', lang: 'TypeScript', loc: 356, commits: 18, heat: 0.61 },
      { name: 'TextureAtlas.ts', ext: '.ts', lang: 'TypeScript', loc: 225, commits: 14, heat: 0.44 },
      { name: 'RayPicker.ts', ext: '.ts', lang: 'TypeScript', loc: 198, commits: 24, heat: 0.81 },
      { name: 'FramePacer.ts', ext: '.ts', lang: 'TypeScript', loc: 164, commits: 11, heat: 0.37 },
      { name: 'ProceduralFacade.ts', ext: '.ts', lang: 'TypeScript', loc: 520, commits: 34, heat: 0.91 },
    ],
  },
  {
    name: 'src/ui',
    files: [
      { name: 'LiquidGlassShell.tsx', ext: '.tsx', lang: 'TSX', loc: 540, commits: 42, heat: 0.95 },
      { name: 'InspectorDrawer.tsx', ext: '.tsx', lang: 'TSX', loc: 492, commits: 36, heat: 0.89 },
      { name: 'CommandSpotlight.tsx', ext: '.tsx', lang: 'TSX', loc: 378, commits: 29, heat: 0.84 },
      { name: 'DistrictMinimap.tsx', ext: '.tsx', lang: 'TSX', loc: 312, commits: 21, heat: 0.72 },
      { name: 'TelemetryBar.tsx', ext: '.tsx', lang: 'TSX', loc: 215, commits: 17, heat: 0.65 },
      { name: 'CommitTimeline.tsx', ext: '.tsx', lang: 'TSX', loc: 288, commits: 23, heat: 0.77 },
      { name: 'CodePreviewPane.tsx', ext: '.tsx', lang: 'TSX', loc: 345, commits: 26, heat: 0.74 },
      { name: 'HoverReticle.tsx', ext: '.tsx', lang: 'TSX', loc: 152, commits: 13, heat: 0.52 },
      { name: 'LanguagePillBar.tsx', ext: '.tsx', lang: 'TSX', loc: 184, commits: 16, heat: 0.59 },
      { name: 'glass-tokens.css', ext: '.css', lang: 'CSS', loc: 264, commits: 31, heat: 0.86 },
      { name: 'animations.css', ext: '.css', lang: 'CSS', loc: 178, commits: 14, heat: 0.48 },
    ],
  },
  {
    name: 'services/indexer',
    files: [
      { name: 'repo_walker.rs', ext: '.rs', lang: 'Rust', loc: 684, commits: 45, heat: 0.93 },
      { name: 'git_graph.rs', ext: '.rs', lang: 'Rust', loc: 590, commits: 38, heat: 0.87 },
      { name: 'ast_metrics.rs', ext: '.rs', lang: 'Rust', loc: 512, commits: 29, heat: 0.78 },
      { name: 'bloom_cache.rs', ext: '.rs', lang: 'Rust', loc: 334, commits: 19, heat: 0.62 },
      { name: 'ignore_rules.rs', ext: '.rs', lang: 'Rust', loc: 245, commits: 16, heat: 0.45 },
      { name: 'diff_heatmap.rs', ext: '.rs', lang: 'Rust', loc: 418, commits: 28, heat: 0.82 },
      { name: 'lib.rs', ext: '.rs', lang: 'Rust', loc: 186, commits: 22, heat: 0.55 },
      { name: 'Cargo.toml', ext: '.toml', lang: 'YAML', loc: 64, commits: 12, heat: 0.31 },
    ],
  },
  {
    name: 'services/ai-copilot',
    files: [
      { name: 'code_embeddings.py', ext: '.py', lang: 'Python', loc: 560, commits: 35, heat: 0.91 },
      { name: 'architecture_rag.py', ext: '.py', lang: 'Python', loc: 478, commits: 28, heat: 0.83 },
      { name: 'hotspot_predictor.py', ext: '.py', lang: 'Python', loc: 420, commits: 24, heat: 0.76 },
      { name: 'token_chunker.py', ext: '.py', lang: 'Python', loc: 295, commits: 17, heat: 0.58 },
      { name: 'vector_store.py', ext: '.py', lang: 'Python', loc: 364, commits: 20, heat: 0.64 },
      { name: 'prompt_templates.py', ext: '.py', lang: 'Python', loc: 210, commits: 14, heat: 0.42 },
      { name: 'eval_harness.py', ext: '.py', lang: 'Python', loc: 338, commits: 18, heat: 0.51 },
      { name: 'server.py', ext: '.py', lang: 'Python', loc: 248, commits: 21, heat: 0.69 },
    ],
  },
  {
    name: 'services/gateway',
    files: [
      { name: 'router.go', ext: '.go', lang: 'Go', loc: 495, commits: 33, heat: 0.86 },
      { name: 'stream_hub.go', ext: '.go', lang: 'Go', loc: 432, commits: 27, heat: 0.81 },
      { name: 'rate_limiter.go', ext: '.go', lang: 'Go', loc: 286, commits: 19, heat: 0.57 },
      { name: 'auth_middleware.go', ext: '.go', lang: 'Go', loc: 344, commits: 24, heat: 0.68 },
      { name: 'telemetry.go', ext: '.go', lang: 'Go', loc: 224, commits: 15, heat: 0.49 },
      { name: 'healthcheck.go', ext: '.go', lang: 'Go', loc: 128, commits: 9, heat: 0.25 },
      { name: 'main.go', ext: '.go', lang: 'Go', loc: 172, commits: 18, heat: 0.52 },
    ],
  },
  {
    name: 'src/layout',
    files: [
      { name: 'SquarifiedDistricts.ts', ext: '.ts', lang: 'TypeScript', loc: 446, commits: 31, heat: 0.88 },
      { name: 'AvenuePlanner.ts', ext: '.ts', lang: 'TypeScript', loc: 318, commits: 22, heat: 0.73 },
      { name: 'SkylineElevation.ts', ext: '.ts', lang: 'TypeScript', loc: 234, commits: 18, heat: 0.66 },
      { name: 'ParcelPacker.ts', ext: '.ts', lang: 'TypeScript', loc: 290, commits: 20, heat: 0.61 },
      { name: 'DistrictColors.ts', ext: '.ts', lang: 'TypeScript', loc: 142, commits: 11, heat: 0.39 },
      { name: 'BoundsSolver.ts', ext: '.ts', lang: 'TypeScript', loc: 175, commits: 13, heat: 0.44 },
    ],
  },
  {
    name: 'src/state',
    files: [
      { name: 'CityStore.ts', ext: '.ts', lang: 'TypeScript', loc: 382, commits: 29, heat: 0.82 },
      { name: 'SelectionSlice.ts', ext: '.ts', lang: 'TypeScript', loc: 248, commits: 21, heat: 0.71 },
      { name: 'FilterReducer.ts', ext: '.ts', lang: 'TypeScript', loc: 215, commits: 16, heat: 0.58 },
      { name: 'CameraBookmarks.ts', ext: '.ts', lang: 'TypeScript', loc: 164, commits: 12, heat: 0.46 },
      { name: 'ShortcutBus.ts', ext: '.ts', lang: 'TypeScript', loc: 192, commits: 15, heat: 0.53 },
    ],
  },
  {
    name: 'packages/db',
    files: [
      { name: 'schema.sql', ext: '.sql', lang: 'SQL', loc: 368, commits: 22, heat: 0.63 },
      { name: 'migrations_v4.sql', ext: '.sql', lang: 'SQL', loc: 284, commits: 17, heat: 0.54 },
      { name: 'commit_rollup.sql', ext: '.sql', lang: 'SQL', loc: 212, commits: 14, heat: 0.47 },
      { name: 'QueryBuilder.ts', ext: '.ts', lang: 'TypeScript', loc: 326, commits: 20, heat: 0.61 },
      { name: 'PoolManager.ts', ext: '.ts', lang: 'TypeScript', loc: 196, commits: 13, heat: 0.38 },
    ],
  },
  {
    name: 'apps/macos-bridge',
    files: [
      { name: 'MetalSurfaceView.swift', ext: '.swift', lang: 'Swift', loc: 468, commits: 26, heat: 0.79 },
      { name: 'LiquidVibrancy.swift', ext: '.swift', lang: 'Swift', loc: 312, commits: 21, heat: 0.74 },
      { name: 'MenuBarAgent.swift', ext: '.swift', lang: 'Swift', loc: 234, commits: 14, heat: 0.49 },
      { name: 'FSEventsWatcher.swift', ext: '.swift', lang: 'Swift', loc: 276, commits: 18, heat: 0.62 },
    ],
  },
  {
    name: 'infra/scripts',
    files: [
      { name: 'deploy-edge.sh', ext: '.sh', lang: 'Shell', loc: 186, commits: 14, heat: 0.45 },
      { name: 'bench-fps.sh', ext: '.sh', lang: 'Shell', loc: 142, commits: 11, heat: 0.52 },
      { name: 'ci-matrix.yml', ext: '.yml', lang: 'YAML', loc: 198, commits: 16, heat: 0.48 },
      { name: 'docker-compose.yml', ext: '.yml', lang: 'YAML', loc: 154, commits: 12, heat: 0.34 },
      { name: 'release.mjs', ext: '.mjs', lang: 'JavaScript', loc: 228, commits: 15, heat: 0.41 },
    ],
  },
  {
    name: 'docs',
    files: [
      { name: 'ARCHITECTURE.md', ext: '.md', lang: 'Markdown', loc: 340, commits: 19, heat: 0.62 },
      { name: 'RENDERING_BUDGET.md', ext: '.md', lang: 'Markdown', loc: 218, commits: 12, heat: 0.48 },
      { name: 'LIQUID_GLASS_SPEC.md', ext: '.md', lang: 'Markdown', loc: 265, commits: 16, heat: 0.59 },
      { name: 'API_REFERENCE.md', ext: '.md', lang: 'Markdown', loc: 294, commits: 14, heat: 0.43 },
      { name: 'CHANGELOG.md', ext: '.md', lang: 'Markdown', loc: 412, commits: 38, heat: 0.84 },
    ],
  },
  {
    name: 'root',
    files: [
      { name: 'package.json', ext: '.json', lang: 'JSON', loc: 94, commits: 32, heat: 0.72 },
      { name: 'tsconfig.json', ext: '.json', lang: 'JSON', loc: 48, commits: 9, heat: 0.24 },
      { name: 'vite.config.ts', ext: '.ts', lang: 'TypeScript', loc: 86, commits: 18, heat: 0.56 },
      { name: 'index.html', ext: '.html', lang: 'HTML', loc: 42, commits: 8, heat: 0.28 },
      { name: 'README.md', ext: '.md', lang: 'Markdown', loc: 184, commits: 24, heat: 0.67 },
    ],
  },
];

const DEMO_AUTHORS = ['Jeremy Lin', 'Elena Vance', 'Marcus Chen', 'Sora Takahashi', 'Aria Patel'];

const COMMIT_VERBS = [
  'perf: optimize instanced matrix updates for',
  'feat: add liquid glass refraction pass to',
  'fix: prevent frustum flicker in',
  'refactor: streamline zero-alloc loop in',
  'style: tune neon specular highlights for',
  'chore: tighten type bounds in',
];

function buildDemoCommits(fileName: string, count: number, seed: number): CommitInfo[] {
  const n = Math.min(5, Math.max(2, Math.floor(count / 6)));
  const commits: CommitInfo[] = [];
  const now = Date.now();
  for (let i = 0; i < n; i++) {
    const hoursAgo = (i * 19 + ((seed * 7) % 14) + 1) * (i === 0 ? 1 : 2);
    const date = new Date(now - hoursAgo * 3600 * 1000).toISOString();
    const rel = hoursAgo < 24 ? `${hoursAgo}h ago` : `${Math.floor(hoursAgo / 24)}d ago`;
    const hash = ((seed * 2654435761 + i * 97531) >>> 0).toString(16).padStart(7, '0').slice(0, 7);
    const author = DEMO_AUTHORS[(seed + i) % DEMO_AUTHORS.length];
    const verb = COMMIT_VERBS[(seed + i * 2) % COMMIT_VERBS.length];
    commits.push({
      hash,
      author,
      date,
      relativeTime: rel,
      message: `${verb} ${fileName}`,
    });
  }
  return commits;
}

function buildDemoSnippet(name: string, lang: string, district: string, loc: number): string {
  if (lang === 'Rust') {
    return `// ${district}/${name} (${loc} lines)\nuse std::path::Path;\nuse crate::metrics::{FileHeat, SkylineNode};\n\npub struct DistrictIndexer {\n    max_depth: usize,\n    follow_symlinks: bool,\n}\n\nimpl DistrictIndexer {\n    pub fn scan_parcel(&self, root: &Path) -> Vec<SkylineNode> {\n        // Zero-copy parallel walk with bloom-filtered ignore rules\n        let mut nodes = Vec::with_capacity(256);\n        tracing::info!(?root, "indexing district parcel");\n        nodes\n    }\n}\n`;
  }
  if (lang === 'Python') {
    return `# ${district}/${name} (${loc} lines)\nfrom dataclasses import dataclass\nimport numpy as np\n\n@dataclass(slots=True)\nclass CodeHotspot:\n    path: str\n    churn_score: float\n    embedding: np.ndarray\n\ndef rank_skyline_hotspots(files: list[CodeHotspot], top_k: int = 12) -> list[CodeHotspot]:\n    \"\"\"Rank files by normalized git velocity and structural centrality.\"\"\"\n    return sorted(files, key=lambda item: item.churn_score, reverse=True)[:top_k]\n`;
  }
  if (lang === 'Go') {
    return `// ${district}/${name} (${loc} lines)\npackage gateway\n\nimport (\n\t"context"\n\t"time"\n)\n\ntype StreamHub struct {\n\theartbeat time.Duration\n\tclients   map[string]chan []byte\n}\n\nfunc (h *StreamHub) Broadcast(ctx context.Context, payload []byte) error {\n\tselect {\n\tcase <-ctx.Done():\n\t\treturn ctx.Err()\n\tdefault:\n\t\treturn nil\n\t}\n}\n`;
  }
  if (lang === 'Shader') {
    return `// ${district}/${name} (${loc} lines)\nprecision highp float;\n\nuniform float uTime;\nuniform vec3 uAccentColor;\nvarying vec2 vUv;\n\nvoid main() {\n  float pulse = 0.72 + 0.28 * sin(uTime * 1.8 + vUv.y * 12.0);\n  vec3 glow = uAccentColor * pulse * smoothstep(0.0, 1.0, vUv.y);\n  gl_FragColor = vec4(glow, 0.92);\n}\n`;
  }
  if (lang === 'Swift') {
    return `// ${district}/${name} (${loc} lines)\nimport SwiftUI\nimport MetalKit\n\nstruct LiquidGlassSurface: NSViewRepresentable {\n    var cornerRadius: CGFloat = 20\n    var tintOpacity: Double = 0.42\n\n    func makeNSView(context: Context) -> NSVisualEffectView {\n        let view = NSVisualEffectView()\n        view.material = .hudWindow\n        view.blendingMode = .behindWindow\n        view.state = .active\n        return view\n    }\n\n    func updateNSView(_ nsView: NSVisualEffectView, context: Context) {}\n}\n`;
  }
  return `// ${district}/${name} (${loc} lines)\n// Hyperion OS — Nebula Core Architecture\n\nexport interface TelemetrySample {\n  readonly timestamp: number;\n  readonly frameMs: number;\n  readonly drawCalls: number;\n  readonly activeDistrict: string;\n}\n\nexport function computeSkylineElevation(loc: number, activity: number): number {\n  const structuralHeight = Math.log2(Math.max(8, loc)) * 2.85;\n  const activityBoost = 1 + activity * 0.14;\n  return Number((structuralHeight * activityBoost).toFixed(2));\n}\n\nexport const MODULE_SIGNATURE = {\n  district: '${district}',\n  file: '${name}',\n  linesOfCode: ${loc},\n} as const;\n`;
}

export interface DemoCityMeta {
  id: 'hyperion-core' | 'aether-kernel' | 'lumina-studio';
  name: string;
  tagline: string;
}

export const DEMO_CITIES: DemoCityMeta[] = [
  {
    id: 'hyperion-core',
    name: 'hyperion-core',
    tagline: '3D Engine & AI Platform',
  },
  {
    id: 'aether-kernel',
    name: 'aether-kernel',
    tagline: 'Rust Microkernel & Mesh',
  },
  {
    id: 'lumina-studio',
    name: 'lumina-studio',
    tagline: 'Design System & WebGL',
  },
];

const AETHER_KERNEL_BLUEPRINTS: DemoDistrictBlueprint[] = [
  {
    name: 'kernel/sched',
    files: [
      { name: 'work_stealer.rs', ext: '.rs', lang: 'Rust', loc: 785, commits: 54, heat: 0.96 },
      { name: 'preempt_timer.rs', ext: '.rs', lang: 'Rust', loc: 520, commits: 36, heat: 0.89 },
      { name: 'numa_balancer.rs', ext: '.rs', lang: 'Rust', loc: 610, commits: 41, heat: 0.91 },
      { name: 'runqueue.rs', ext: '.rs', lang: 'Rust', loc: 445, commits: 28, heat: 0.78 },
      { name: 'futex_wait.rs', ext: '.rs', lang: 'Rust', loc: 340, commits: 22, heat: 0.65 },
      { name: 'context_switch.c', ext: '.c', lang: 'C', loc: 295, commits: 19, heat: 0.72 },
      { name: 'cpu_topology.c', ext: '.c', lang: 'C', loc: 260, commits: 15, heat: 0.52 },
    ],
  },
  {
    name: 'kernel/mm',
    files: [
      { name: 'slab_allocator.rs', ext: '.rs', lang: 'Rust', loc: 690, commits: 44, heat: 0.93 },
      { name: 'page_table.rs', ext: '.rs', lang: 'Rust', loc: 580, commits: 35, heat: 0.85 },
      { name: 'virt_arena.rs', ext: '.rs', lang: 'Rust', loc: 430, commits: 26, heat: 0.74 },
      { name: 'tlb_shootdown.c', ext: '.c', lang: 'C', loc: 315, commits: 21, heat: 0.68 },
      { name: 'oom_reaper.rs', ext: '.rs', lang: 'Rust', loc: 245, commits: 14, heat: 0.48 },
      { name: 'hugepages.rs', ext: '.rs', lang: 'Rust', loc: 310, commits: 18, heat: 0.59 },
    ],
  },
  {
    name: 'mesh/transport',
    files: [
      { name: 'quic_mux.go', ext: '.go', lang: 'Go', loc: 640, commits: 47, heat: 0.92 },
      { name: 'gossip_ring.go', ext: '.go', lang: 'Go', loc: 530, commits: 38, heat: 0.87 },
      { name: 'raft_log.go', ext: '.go', lang: 'Go', loc: 710, commits: 51, heat: 0.95 },
      { name: 'zero_copy_io.go', ext: '.go', lang: 'Go', loc: 420, commits: 29, heat: 0.81 },
      { name: 'tls_handshake.go', ext: '.go', lang: 'Go', loc: 365, commits: 24, heat: 0.69 },
      { name: 'health_probe.go', ext: '.go', lang: 'Go', loc: 215, commits: 16, heat: 0.51 },
    ],
  },
  {
    name: 'storage/wal',
    files: [
      { name: 'segment_writer.rs', ext: '.rs', lang: 'Rust', loc: 560, commits: 33, heat: 0.86 },
      { name: 'compactor.rs', ext: '.rs', lang: 'Rust', loc: 495, commits: 27, heat: 0.79 },
      { name: 'crc32c_simd.c', ext: '.c', lang: 'C', loc: 280, commits: 17, heat: 0.61 },
      { name: 'snapshot_index.sql', ext: '.sql', lang: 'SQL', loc: 320, commits: 20, heat: 0.64 },
      { name: 'ledger_schema.sql', ext: '.sql', lang: 'SQL', loc: 245, commits: 15, heat: 0.53 },
    ],
  },
  {
    name: 'ops/cluster',
    files: [
      { name: 'bootstrap.sh', ext: '.sh', lang: 'Shell', loc: 240, commits: 19, heat: 0.66 },
      { name: 'chaos_netem.sh', ext: '.sh', lang: 'Shell', loc: 195, commits: 14, heat: 0.58 },
      { name: 'topology.yml', ext: '.yml', lang: 'YAML', loc: 210, commits: 22, heat: 0.71 },
      { name: 'prometheus.yml', ext: '.yml', lang: 'YAML', loc: 165, commits: 12, heat: 0.44 },
      { name: 'bench_suite.py', ext: '.py', lang: 'Python', loc: 385, commits: 25, heat: 0.77 },
    ],
  },
  {
    name: 'docs',
    files: [
      { name: 'KERNEL_DESIGN.md', ext: '.md', lang: 'Markdown', loc: 420, commits: 29, heat: 0.74 },
      { name: 'RAFT_INVARIANTS.md', ext: '.md', lang: 'Markdown', loc: 315, commits: 18, heat: 0.61 },
      { name: 'BENCHMARKS.md', ext: '.md', lang: 'Markdown', loc: 260, commits: 23, heat: 0.72 },
      { name: 'SECURITY_MODEL.md', ext: '.md', lang: 'Markdown', loc: 210, commits: 14, heat: 0.49 },
    ],
  },
];

const LUMINA_STUDIO_BLUEPRINTS: DemoDistrictBlueprint[] = [
  {
    name: 'src/canvas',
    files: [
      { name: 'WebGLCompositor.ts', ext: '.ts', lang: 'TypeScript', loc: 720, commits: 52, heat: 0.95 },
      { name: 'BezierEngine.ts', ext: '.ts', lang: 'TypeScript', loc: 590, commits: 41, heat: 0.9 },
      { name: 'SpringPhysics.ts', ext: '.ts', lang: 'TypeScript', loc: 460, commits: 34, heat: 0.86 },
      { name: 'ColorGrading.glsl', ext: '.glsl', lang: 'Shader', loc: 340, commits: 26, heat: 0.84 },
      { name: 'GlassRefract.glsl', ext: '.glsl', lang: 'Shader', loc: 295, commits: 22, heat: 0.81 },
      { name: 'TileCache.ts', ext: '.ts', lang: 'TypeScript', loc: 380, commits: 21, heat: 0.66 },
      { name: 'HitTester.ts', ext: '.ts', lang: 'TypeScript', loc: 265, commits: 18, heat: 0.59 },
    ],
  },
  {
    name: 'src/components',
    files: [
      { name: 'StageViewport.tsx', ext: '.tsx', lang: 'TSX', loc: 540, commits: 43, heat: 0.93 },
      { name: 'LayerInspector.tsx', ext: '.tsx', lang: 'TSX', loc: 480, commits: 37, heat: 0.88 },
      { name: 'TimelineScrubber.tsx', ext: '.tsx', lang: 'TSX', loc: 415, commits: 31, heat: 0.82 },
      { name: 'ColorWheel.tsx', ext: '.tsx', lang: 'TSX', loc: 325, commits: 24, heat: 0.75 },
      { name: 'CommandBar.tsx', ext: '.tsx', lang: 'TSX', loc: 290, commits: 21, heat: 0.71 },
      { name: 'ToolbarDock.tsx', ext: '.tsx', lang: 'TSX', loc: 235, commits: 17, heat: 0.62 },
      { name: 'ExportModal.tsx', ext: '.tsx', lang: 'TSX', loc: 310, commits: 19, heat: 0.64 },
    ],
  },
  {
    name: 'packages/tokens',
    files: [
      { name: 'surfaces.css', ext: '.css', lang: 'CSS', loc: 340, commits: 35, heat: 0.89 },
      { name: 'typography.css', ext: '.css', lang: 'CSS', loc: 260, commits: 24, heat: 0.76 },
      { name: 'motion.css', ext: '.css', lang: 'CSS', loc: 215, commits: 19, heat: 0.68 },
      { name: 'palette.json', ext: '.json', lang: 'JSON', loc: 180, commits: 22, heat: 0.71 },
      { name: 'breakpoints.json', ext: '.json', lang: 'JSON', loc: 95, commits: 11, heat: 0.42 },
    ],
  },
  {
    name: 'packages/export',
    files: [
      { name: 'svgSerializer.ts', ext: '.ts', lang: 'TypeScript', loc: 470, commits: 29, heat: 0.79 },
      { name: 'pngEncoder.js', ext: '.js', lang: 'JavaScript', loc: 390, commits: 23, heat: 0.71 },
      { name: 'webmMuxer.js', ext: '.js', lang: 'JavaScript', loc: 440, commits: 26, heat: 0.75 },
      { name: 'pdfVector.ts', ext: '.ts', lang: 'TypeScript', loc: 360, commits: 19, heat: 0.62 },
    ],
  },
  {
    name: 'docs',
    files: [
      { name: 'DESIGN_SYSTEM.md', ext: '.md', lang: 'Markdown', loc: 390, commits: 27, heat: 0.77 },
      { name: 'SHADER_GUIDE.md', ext: '.md', lang: 'Markdown', loc: 280, commits: 18, heat: 0.63 },
      { name: 'KEYBOARD_MAP.md', ext: '.md', lang: 'Markdown', loc: 175, commits: 14, heat: 0.51 },
    ],
  },
];

export function createDemoCity(
  demoId: DemoCityMeta['id'] = 'hyperion-core'
): CityScanResult {
  const blueprints =
    demoId === 'aether-kernel'
      ? AETHER_KERNEL_BLUEPRINTS
      : demoId === 'lumina-studio'
        ? LUMINA_STUDIO_BLUEPRINTS
        : DEMO_BLUEPRINTS;
  const files: FileNode[] = [];
  let seed = demoId === 'aether-kernel' ? 97 : demoId === 'lumina-studio' ? 211 : 17;

  for (const district of blueprints) {
    for (const f of district.files) {
      seed += 13;
      const relPath = district.name === 'root' ? f.name : `${district.name}/${f.name}`;
      const ageHours = Math.max(1, Math.round((1 - f.heat) * 420));
      files.push({
        id: relPath,
        name: f.name,
        path: relPath,
        district: district.name,
        extension: f.ext,
        language: f.lang,
        loc: f.loc,
        bytes: f.loc * 34,
        lastModifiedMs: Date.now() - ageHours * 3600 * 1000,
        commitCount: f.commits,
        recentActivity: f.heat,
        commits: buildDemoCommits(f.name, f.commits, seed),
        snippet: buildDemoSnippet(f.name, f.lang, district.name, f.loc),
      });
    }
  }

  const districtMap = new Map<
    string,
    { fileCount: number; totalLoc: number; langCounts: Map<string, number>; activitySum: number }
  >();
  const langMap = new Map<string, { fileCount: number; totalLoc: number }>();

  let totalLoc = 0;
  for (const f of files) {
    totalLoc += f.loc;
    const d = districtMap.get(f.district) ?? {
      fileCount: 0,
      totalLoc: 0,
      langCounts: new Map<string, number>(),
      activitySum: 0,
    };
    d.fileCount += 1;
    d.totalLoc += f.loc;
    d.activitySum += f.recentActivity;
    d.langCounts.set(f.language, (d.langCounts.get(f.language) ?? 0) + f.loc);
    districtMap.set(f.district, d);

    const l = langMap.get(f.language) ?? { fileCount: 0, totalLoc: 0 };
    l.fileCount += 1;
    l.totalLoc += f.loc;
    langMap.set(f.language, l);
  }

  const districts: DistrictSummary[] = Array.from(districtMap.entries())
    .map(([name, info]) => {
      let dominantLanguage = 'TypeScript';
      let maxLoc = -1;
      for (const [lang, loc] of info.langCounts.entries()) {
        if (loc > maxLoc) {
          maxLoc = loc;
          dominantLanguage = lang;
        }
      }
      return {
        name,
        fileCount: info.fileCount,
        totalLoc: info.totalLoc,
        dominantLanguage,
        avgActivity: Number((info.activitySum / Math.max(1, info.fileCount)).toFixed(3)),
      };
    })
    .sort((a, b) => b.totalLoc - a.totalLoc);

  const languages: LanguageStat[] = Array.from(langMap.entries())
    .map(([language, stat]) => ({
      language,
      color: getLanguageColor(language),
      fileCount: stat.fileCount,
      totalLoc: stat.totalLoc,
    }))
    .sort((a, b) => b.totalLoc - a.totalLoc);

  return {
    repoName: demoId,
    repoPath: `demo://${demoId}`,
    isDemo: true,
    isGitRepo: true,
    scannedAt: new Date().toISOString(),
    truncated: false,
    totalFiles: files.length,
    totalLoc,
    totalDistricts: districts.length,
    files,
    districts,
    languages,
  };
}
