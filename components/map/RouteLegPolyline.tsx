"use client";

import { useEffect, useState, type ReactNode } from "react";
import type { LeafletEventHandlerFnMap, PathOptions } from "leaflet";
import { Polyline } from "react-leaflet";
import { computeLandRoute } from "@/lib/landRoute";
import { computeSeaRoute } from "@/lib/seaRoute";
import { greatCirclePath, splitAtDateLine, type LegMode, type LegPoint, type Path } from "@/lib/routeGeometry";

export { greatCirclePath, pointAlongPath, splitAtDateLine, wrapPoint, type LegMode, type LegPoint } from "@/lib/routeGeometry";

/**
 * The drawn path of one leg: along the roads on land, along shipping lanes at
 * sea, and a straight flight arc in the air. `null` while a road or sea path
 * is still loading; a straight line when none can be found.
 */
export function useLegPath(from: LegPoint, to: LegPoint, mode: LegMode): Path | null {
  const [path, setPath] = useState<Path | null>(() => (mode === "air" ? greatCirclePath(from, to) : null));

  useEffect(() => {
    if (mode === "air") {
      setPath(greatCirclePath(from, to));
      return;
    }
    let cancelled = false;
    setPath(null);
    const straight: Path = [
      [from.lat, from.lng],
      [to.lat, to.lng],
    ];
    const request = mode === "sea" ? computeSeaRoute(from, to) : computeLandRoute(from, to);
    request.then((route) => {
      if (!cancelled) setPath(route && route.length >= 2 ? route : straight);
    });
    return () => {
      cancelled = true;
    };
    // The points are compared by value; new objects with the same place must not refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [from.lat, from.lng, to.lat, to.lng, mode]);

  return path;
}

interface Props {
  from: LegPoint;
  to: LegPoint;
  mode: LegMode;
  pathOptions: PathOptions;
  eventHandlers?: LeafletEventHandlerFnMap;
  children?: ReactNode;
}

/** One leg on the map, drawn the way its transport actually travels. */
export function RouteLegPolyline({ from, to, mode, pathOptions, eventHandlers, children }: Props) {
  const path = useLegPath(from, to, mode);
  if (!path) return null;
  return (
    <Polyline positions={splitAtDateLine(path)} pathOptions={pathOptions} eventHandlers={eventHandlers}>
      {children}
    </Polyline>
  );
}
