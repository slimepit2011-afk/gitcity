import React from 'react';
import { getLanguageColor } from '../data/languages';
import { getMaterialDisplayName } from '../layout/cityLayout';
import type { PlacedBuilding } from '../types/city';

interface HoverTooltipProps {
  building: PlacedBuilding | null;
  x: number;
  y: number;
}

export const HoverTooltip: React.FC<HoverTooltipProps> = ({ building, x, y }) => {
  if (!building) return null;

  const { file } = building;
  const color = getLanguageColor(file.language);

  const vw = typeof window !== 'undefined' ? window.innerWidth : 1440;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 900;
  const left = Math.min(vw - 240, Math.max(12, x + 14));
  const top = Math.min(vh - 88, Math.max(12, y - 12));

  return (
    <div
      className="pointer-events-none fixed z-40 w-56 rounded-2xl vision-glass-popover px-3.5 py-2.5"
      style={{ transform: `translate3d(${left}px, ${top}px, 0)` }}
    >
      <div className="flex items-center gap-2">
        <span
          className="h-2 w-2 shrink-0 rounded-full"
          style={{ backgroundColor: color }}
        />
        <span className="truncate text-[13px] font-medium">{file.name}</span>
      </div>
      <div className="mt-1 flex items-center justify-between text-[11px] opacity-60">
        <span className="truncate pr-2">{getMaterialDisplayName(building.materialKind)}</span>
        <span className="shrink-0 tabular-nums font-medium opacity-90">
          {file.loc.toLocaleString()} LOC
        </span>
      </div>
    </div>
  );
};
