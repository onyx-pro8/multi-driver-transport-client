/**
 * Airport and port search for the air and sea zone terminals. The lists are
 * static files in public/data, built by scripts/build-terminal-data.mjs from
 * OurAirports (public domain) and Upply's seaports list (CC BY), and loaded
 * the first time someone searches.
 */

export type TerminalKind = "air" | "sea";

export interface Terminal {
  kind: TerminalKind;
  /** "Toronto Pearson International Airport", "Port of Halifax". */
  name: string;
  /** IATA code for an airport ("YYZ"), UN/LOCODE for a port ("CAHAL"). */
  code: string | null;
  /** ICAO code of an airport ("CYYZ"). */
  icao: string | null;
  city: string | null;
  /** ISO country code, e.g. "CA". */
  country: string;
  lat: number;
  lng: number;
  /** Large airport, or a port on Natural Earth's list of major ports. */
  major: boolean;
}

export const TERMINAL_DATA_CREDIT: Record<TerminalKind, string> = {
  air: "Airports from OurAirports",
  sea: "Ports from Upply (CC BY)",
};

interface Indexed {
  terminal: Terminal;
  /** Normalized words of the name, city, codes, other names and country. */
  words: string[];
  name: string;
  city: string;
  codes: string[];
  rank: number;
}

type AirportRow = [string, string, string, string, string, number, number, number, string];
type PortRow = [string, string, string, number, number, number];

/** "Montréal–Trudeau" → "montreal trudeau". */
export function normalizeSearch(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

let regionNames: Intl.DisplayNames | null | undefined;

/** "CA" → "Canada" (the code itself when the browser can't name it). */
export function countryName(code: string): string {
  if (regionNames === undefined) {
    try {
      regionNames = new Intl.DisplayNames(["en"], { type: "region" });
    } catch {
      regionNames = null;
    }
  }
  try {
    return regionNames?.of(code) ?? code;
  } catch {
    return code;
  }
}

const PORT_WORDS = /\b(port|ports|harbou?r|haven|terminal|terminals|dock|docks|pier|wharf|marina|anchorage)\b/i;

/** Port names in the list are often the bare town ("Halifax"): show them as "Port of Halifax". */
function portName(name: string): string {
  return PORT_WORDS.test(name) ? name : `Port of ${name}`;
}

function index(kind: TerminalKind, row: AirportRow | PortRow): Indexed {
  if (kind === "air") {
    const [name, iata, icao, city, country, lat, lng, rank, keywords] = row as AirportRow;
    const terminal: Terminal = {
      kind,
      name,
      code: iata || null,
      icao: icao || null,
      city: city || null,
      country,
      lat,
      lng,
      major: rank === 0,
    };
    const codes = [iata, icao].filter(Boolean).map((c) => c.toLowerCase());
    const text = normalizeSearch(`${name} ${city} ${keywords} ${countryName(country)}`);
    return { terminal, words: [...text.split(" "), ...codes], name: normalizeSearch(name), city: normalizeSearch(city), codes, rank };
  }
  const [rawName, locode, country, lat, lng, rank] = row as PortRow;
  const name = portName(rawName);
  const terminal: Terminal = {
    kind,
    name,
    code: locode || null,
    icao: null,
    city: null,
    country,
    lat,
    lng,
    major: rank === 0,
  };
  const codes = locode ? [locode.toLowerCase(), locode.slice(2).toLowerCase()] : [];
  const text = normalizeSearch(`${name} ${countryName(country)}`);
  // "Port of Miami" should rank as a name that starts with "Miami".
  const bare = normalizeSearch(rawName.replace(/^port of\s+/i, ""));
  return { terminal, words: [...text.split(" "), ...codes], name: bare, city: "", codes, rank };
}

const lists: Partial<Record<TerminalKind, Promise<Indexed[]>>> = {};

function loadList(kind: TerminalKind): Promise<Indexed[]> {
  const cached = lists[kind];
  if (cached) return cached;
  const loading = fetch(kind === "air" ? "/data/airports.json" : "/data/ports.json")
    .then((res) => {
      if (!res.ok) throw new Error(`Could not load the ${kind === "air" ? "airport" : "port"} list (${res.status})`);
      return res.json() as Promise<{ rows: (AirportRow | PortRow)[] }>;
    })
    .then((data) => data.rows.map((row) => index(kind, row)));
  // A failed load is tried again on the next search.
  loading.catch(() => {
    if (lists[kind] === loading) delete lists[kind];
  });
  lists[kind] = loading;
  return loading;
}

/**
 * Airports (air) or ports (sea) matching what was typed. Every typed word has
 * to start a word of the name, town, code or country, so "toro pear" finds
 * Toronto Pearson and "YYZ" finds it by code. An exact code ranks first, then
 * names that start with the text, then large airports and major ports.
 */
export async function searchTerminals(kind: TerminalKind, query: string, limit = 8): Promise<Terminal[]> {
  const q = normalizeSearch(query);
  if (q.length < 2) return [];
  const tokens = q.split(" ");
  const list = await loadList(kind);
  const hits: { score: number; item: Indexed }[] = [];
  for (const item of list) {
    let score: number;
    if (item.codes.includes(q)) {
      score = 1000;
    } else {
      if (!tokens.every((token) => item.words.some((word) => word.startsWith(token)))) continue;
      score = 100;
      if (item.name.startsWith(q)) score += 60;
      else if (item.city.startsWith(q)) score += 40;
      else if (tokens.every((token) => item.name.split(" ").some((word) => word.startsWith(token)))) score += 20;
    }
    score -= item.rank * 50;
    hits.push({ score, item });
  }
  hits.sort((a, b) => b.score - a.score || a.item.terminal.name.length - b.item.terminal.name.length);
  return hits.slice(0, limit).map((hit) => hit.item.terminal);
}

/** The name a zone stores for its terminal: "Toronto Pearson International Airport (YYZ)". */
export function terminalHubName(terminal: Terminal): string {
  return terminal.kind === "air" && terminal.code ? `${terminal.name} (${terminal.code})` : terminal.name;
}

/** "Toronto, Canada". */
export function terminalPlace(terminal: Terminal): string {
  const country = countryName(terminal.country);
  return terminal.city && normalizeSearch(terminal.city) !== normalizeSearch(country)
    ? `${terminal.city}, ${country}`
    : country;
}
