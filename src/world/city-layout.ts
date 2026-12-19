import { terrainHeight } from '../core/contracts';

export type CityQuality = 'low' | 'medium' | 'high';
export interface CityBuilding {
  readonly id: number; readonly north: number; readonly east: number;
  readonly width: number; readonly depth: number; readonly height: number;
  readonly baseM: number; readonly tower: boolean; readonly tint01: number;
}
export interface CityRoad {
  readonly north: number; readonly east: number; readonly width: number;
  readonly length: number; readonly orientation: 'north' | 'east'; readonly baseM: number;
}
export interface CityLayout { readonly buildings: readonly CityBuilding[]; readonly roads: readonly CityRoad[] }
export const CITY_BOUNDS = { minNorth: -6200, maxNorth: 35000, minEast: 60, maxEast: 5000 } as const;
/** Integer mixer used solely for repeatable procedural scenery, never security. */
function random(id: number, channel = 0): number {
  let v = (Math.imul(id + 104729, 1664525) + Math.imul(channel + 1, 1013904223)) >>> 0;
  v = Math.imul(v ^ (v >>> 16), 2246822519) >>> 0;
  return ((v ^ (v >>> 13)) >>> 0) / 4294967296;
}
export function cityFootprintContains(north: number, east: number): boolean {
  return Number.isFinite(north) && Number.isFinite(east)
    && north >= CITY_BOUNDS.minNorth && north <= CITY_BOUNDS.maxNorth
    && east >= CITY_BOUNDS.minEast && east <= CITY_BOUNDS.maxEast
    && !(Math.abs(north) < 1950 && east < 380);
}
const roadDistance = (v: number, offset: number, period: number) => {
  const p = ((v - offset) % period + period) % period; return Math.min(p, period - p);
};
let candidates: CityBuilding[] | undefined;
let roads: CityRoad[] | undefined;
const cache = new Map<CityQuality, CityLayout>();
export function generateCityLayout(profile: CityQuality = 'medium'): CityLayout {
  const old = cache.get(profile); if (old) return old;
  if (!candidates) {
    const ranked: { building: CityBuilding; rank: number }[] = [];
    for (let row = 0; row <= 490; row++) for (let col = 0; col < 59; col++) {
      const id = row * 64 + col;
      const north = -6170 + row * 84, east = 84 + col * 84;
      if (!cityFootprintContains(north, east) || roadDistance(east,168,336)<40 || roadDistance(north,-6000,420)<38) continue;
      const centre = [-1600, 6500, 15300, 25800, 33000].reduce((best,n) => Math.min(best, Math.hypot((north-n)/1.2,east-1050)), Infinity);
      const tower = centre < 900 && random(id,1) > 0.72;
      const width = tower ? 32 + random(id,2)*23 : 28 + random(id,2)*34;
      const depth = tower ? 32 + random(id,3)*24 : 30 + random(id,3)*28;
      const height = tower ? 85 + (1-centre/1200)*115 + random(id,4)*52 : 10 + random(id,4)**2*44;
      const baseM = Math.max(...[-1,1].flatMap(n => [-1,1].map(e => terrainHeight(north+n*depth/2,east+e*width/2))));
      ranked.push({ building:{id,north,east,width,depth,height,baseM,tower,tint01:random(id,5)}, rank:random(id,7) - (tower ? 1 : 0) });
    }
    ranked.sort((a,b)=>a.rank-b.rank || a.building.id-b.building.id);
    candidates = ranked.slice(0,5000).map(r=>r.building);
    roads = [];
    // Segments follow the same terrain elevation as physics. No geometry over the runway reserve.
    for (let east = 168; east < 5000; east += 336) for (let north = -6125; north < 34900; north += 250) {
      if (cityFootprintContains(north-125,east) && cityFootprintContains(north+125,east)) roads.push({north,east,width:east===1176?22:13,length:250,orientation:'north',baseM:terrainHeight(north,east)});
    }
    for (let north = -6000; north < 35000; north += 420) for (let east = 185; east < 4900; east += 250) {
      if (cityFootprintContains(north,east-125) && cityFootprintContains(north,east+125)) roads.push({north,east,width:11,length:250,orientation:'east',baseM:terrainHeight(north,east)});
    }
  }
  const count = profile === 'low' ? 1500 : profile === 'high' ? 5000 : 3000;
  const result: CityLayout = { buildings:candidates.slice(0,count), roads:roads! };
  cache.set(profile,result); return result;
}
