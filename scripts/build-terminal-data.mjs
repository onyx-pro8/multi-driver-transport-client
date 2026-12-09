// Builds the airport and port lists the zone form searches for air and sea terminals.
//
//   node scripts/build-terminal-data.mjs <airports.csv> <upply-seaports.csv> <ne_10m_ports.geojson>
//
// Sources (download each into its own folder first):
//   airports.csv          OurAirports, public domain
//                         https://davidmegginson.github.io/ourairports-data/airports.csv
//   upply-seaports.csv    Upply "Seaports Locations Data", CC BY (credit shown under the port search)
//                         https://www.data.gouv.fr/datasets/6900a8a0460b3d95b01ff77d
//   ne_10m_ports.geojson  Natural Earth ports, public domain; only marks the major ports so they rank first
//                         https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_10m_ports.geojson
//
// Writes public/data/airports.json and public/data/ports.json.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const [airportsCsv, portsCsv, majorPortsGeojson] = process.argv.slice(2);
if (!airportsCsv || !portsCsv || !majorPortsGeojson) {
  console.error("usage: node scripts/build-terminal-data.mjs <airports.csv> <upply-seaports.csv> <ne_10m_ports.geojson>");
  process.exit(1);
}
const outDir = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "data");

/** RFC 4180 CSV: quoted fields, doubled quotes, commas and newlines inside quotes. */
function parseCsv(text, sep = ",") {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += c;
    } else if (c === '"') quoted = true;
    else if (c === sep) {
      row.push(field);
      field = "";
    } else if (c === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (c !== "\r") field += c;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.length > 1);
}

function table(text, sep) {
  const [head, ...rows] = parseCsv(text, sep);
  return rows.map((r) => Object.fromEntries(head.map((h, i) => [h.trim(), (r[i] ?? "").trim()])));
}

const round = (n) => Math.round(Number(n) * 1e4) / 1e4;
const validPoint = (lat, lng) =>
  Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;

function kmBetween(a, b) {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

// Airports: every large and medium airport, and small ones with an IATA code and scheduled flights.
const RANK = { large_airport: 0, medium_airport: 1, small_airport: 2 };
const airports = [];
for (const a of table(readFileSync(airportsCsv, "utf8"), ",")) {
  const rank = RANK[a.type];
  if (rank == null) continue;
  if (rank === 2 && !(a.iata_code && a.scheduled_service === "yes")) continue;
  const lat = round(a.latitude_deg);
  const lng = round(a.longitude_deg);
  if (!a.name || !validPoint(lat, lng)) continue;
  const icao = a.icao_code || (/^[A-Z]{4}$/.test(a.ident) ? a.ident : "");
  // Other names people search by ("Dorval", "Malton", city codes such as YTO), kept short.
  const keywords = a.keywords
    .split(",")
    .map((k) => k.trim())
    .filter((k) => k && k.length <= 40)
    .slice(0, 4)
    .join(", ");
  airports.push([a.name, a.iata_code || "", icao, a.municipality || "", a.iso_country, lat, lng, rank, keywords]);
}
airports.sort((x, y) => x[7] - y[7] || x[0].localeCompare(y[0]));

const ports = [];
const seen = new Set();
for (const p of table(readFileSync(portsCsv, "utf8"), ";")) {
  const lat = round(p.latitude);
  const lng = round(p.longitude);
  if (!p.name || !p.code || seen.has(p.code) || !validPoint(lat, lng)) continue;
  seen.add(p.code);
  ports.push([p.name, p.code, p.country_code, lat, lng, 1]);
}

// Each major port (Natural Earth) marks its one match in the full list, so it ranks first:
// the nearest port within 15 km that shares a word of its name, else the nearest one.
const words = (text) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2);
for (const f of JSON.parse(readFileSync(majorPortsGeojson, "utf8")).features) {
  const m = { lng: f.geometry.coordinates[0], lat: f.geometry.coordinates[1] };
  if (!validPoint(m.lat, m.lng)) continue;
  const name = new Set(words(f.properties.name || ""));
  let best = null;
  for (const port of ports) {
    if (Math.abs(port[3] - m.lat) > 0.3) continue;
    const km = kmBetween(m, { lat: port[3], lng: port[4] });
    if (km > 15) continue;
    const named = words(port[0]).some((w) => name.has(w));
    if (!best || (named && !best.named) || (named === best.named && km < best.km)) best = { port, km, named };
  }
  if (best) best.port[5] = 0;
}
ports.sort((x, y) => x[5] - y[5] || x[0].localeCompare(y[0]));

mkdirSync(outDir, { recursive: true });
writeFileSync(
  join(outDir, "airports.json"),
  JSON.stringify({
    source: "OurAirports (public domain)",
    fields: ["name", "iata", "icao", "city", "country", "lat", "lng", "rank", "keywords"],
    rows: airports,
  })
);
writeFileSync(
  join(outDir, "ports.json"),
  JSON.stringify({
    source: "Upply Seaports Locations Data, CC BY; major ports from Natural Earth",
    fields: ["name", "locode", "country", "lat", "lng", "rank"],
    rows: ports,
  })
);
console.log(
  `airports: ${airports.length} (${airports.filter((a) => a[7] === 0).length} large)`,
  `| ports: ${ports.length} (${ports.filter((p) => p[5] === 0).length} major)`
);
