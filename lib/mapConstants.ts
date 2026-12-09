/** Stable empty array for `H3MapView` `selectedCells` — avoids invalidating memos. */
export const MAP_EMPTY_CELLS: string[] = [];

/** Map preview height on the new-order / zone-connection preview (px). */
export const ORDER_DRAFT_MAP_HEIGHT = 480;

/**
 * Tiles and credit line for every map. Set NEXT_PUBLIC_MAP_TILE_URL and
 * NEXT_PUBLIC_MAP_TILE_ATTRIBUTION in .env.local to use another tile server;
 * the public OpenStreetMap servers below are only for light use.
 */
export const MAP_TILE_URL =
  process.env.NEXT_PUBLIC_MAP_TILE_URL || "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
export const MAP_TILE_ATTRIBUTION =
  process.env.NEXT_PUBLIC_MAP_TILE_ATTRIBUTION ||
  '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>';
