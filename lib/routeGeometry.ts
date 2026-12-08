/**
 * Geometry for drawing delivery legs: flight arcs and points along a path.
 * Pure functions, so they can run anywhere (no map or browser needed).
 */

export type LegMode = "land" | "air" | "sea";
export type LegPoint = { lat: number; lng: number };
export type Path = [number, number][];

const DEG = Math.PI / 180;

/**
 * A flight path: the great-circle arc between two points, which is how planes
 * fly. Short hops stay a straight line; long ones curve on the flat map.
 */
export function greatCirclePath(from: LegPoint, to: LegPoint, steps = 64): Path {
  const straight: Path = [
    [from.lat, from.lng],
    [to.lat, to.lng],
  ];
  const phi1 = from.lat * DEG;
  const lambda1 = from.lng * DEG;
  const phi2 = to.lat * DEG;
  const lambda2 = to.lng * DEG;
  const angle =
    2 *
    Math.asin(
      Math.sqrt(
        Math.sin((phi2 - phi1) / 2) ** 2 + Math.cos(phi1) * Math.cos(phi2) * Math.sin((lambda2 - lambda1) / 2) ** 2
      )
    );
  // Under about 20 km the arc and the straight line are the same.
  if (!Number.isFinite(angle) || angle < 0.003) return straight;

  const path: Path = [];
  let previousLng: number | null = null;
  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const a = Math.sin((1 - f) * angle) / Math.sin(angle);
    const b = Math.sin(f * angle) / Math.sin(angle);
    const x = a * Math.cos(phi1) * Math.cos(lambda1) + b * Math.cos(phi2) * Math.cos(lambda2);
    const y = a * Math.cos(phi1) * Math.sin(lambda1) + b * Math.cos(phi2) * Math.sin(lambda2);
    const z = a * Math.sin(phi1) + b * Math.sin(phi2);
    const lat = Math.atan2(z, Math.sqrt(x * x + y * y)) / DEG;
    let lng = Math.atan2(y, x) / DEG;
    // Keep longitudes continuous over the date line so the map draws one arc.
    if (previousLng != null) {
      while (lng - previousLng > 180) lng -= 360;
      while (lng - previousLng < -180) lng += 360;
    }
    previousLng = lng;
    path.push([lat, lng]);
  }
  return path;
}

function segmentKm(a: [number, number], b: [number, number]): number {
  const dLat = (b[0] - a[0]) * DEG;
  const dLng = (b[1] - a[1]) * DEG;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * DEG) * Math.cos(b[0] * DEG) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/** The point a share of the way along a path (0 = start, 1 = end), measured by distance. */
export function pointAlongPath(path: Path, fraction: number): [number, number] | null {
  if (path.length === 0) return null;
  if (path.length === 1) return path[0];
  const lengths = path.slice(1).map((p, i) => segmentKm(path[i], p));
  const total = lengths.reduce((sum, km) => sum + km, 0);
  if (total === 0) return path[0];
  let target = Math.min(Math.max(fraction, 0), 1) * total;
  for (let i = 0; i < lengths.length; i++) {
    if (target <= lengths[i]) {
      const t = lengths[i] === 0 ? 0 : target / lengths[i];
      const [aLat, aLng] = path[i];
      const [bLat, bLng] = path[i + 1];
      return [aLat + (bLat - aLat) * t, aLng + (bLng - aLng) * t];
    }
    target -= lengths[i];
  }
  return path[path.length - 1];
}

/**
 * A path ready for the map: longitudes back in -180..180 and, where the line
 * crosses the date line, split into pieces that meet at the edge. Without this
 * a Pacific crossing would end on the wrong copy of the world, far from its pin.
 */
export function splitAtDateLine(path: Path): Path[] {
  const wrap = (lng: number) => ((((lng + 180) % 360) + 360) % 360) - 180;
  const parts: Path[] = [];
  let current: Path = [];
  for (let i = 0; i < path.length; i++) {
    const [lat, rawLng] = path[i];
    const lng = wrap(rawLng);
    if (current.length > 0) {
      const [prevLat, prevLng] = current[current.length - 1];
      if (Math.abs(lng - prevLng) > 180) {
        // Where the segment meets the date line, so both pieces reach the edge.
        const edge = prevLng > 0 ? 180 : -180;
        const unwrapped = lng + (prevLng > 0 ? 360 : -360);
        const t = (edge - prevLng) / (unwrapped - prevLng);
        const edgeLat = prevLat + (lat - prevLat) * t;
        current.push([edgeLat, edge]);
        parts.push(current);
        current = [[edgeLat, -edge]];
      }
    }
    current.push([lat, lng]);
  }
  if (current.length > 0) parts.push(current);
  return parts.filter((part) => part.length >= 2);
}

/** A point on the map with its longitude in -180..180. */
export function wrapPoint([lat, lng]: [number, number]): [number, number] {
  return [lat, ((((lng + 180) % 360) + 360) % 360) - 180];
}
