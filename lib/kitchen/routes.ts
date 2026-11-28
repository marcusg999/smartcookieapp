import type { Stop } from "./logic";

/** Group 4e: a stop's driver and place in the run, as saved in route_stops. */
export type RouteAssignment = { stop_key: string; driver_id: string | null; position: number | null };
export type RoutedStop = Stop & { driverId: string | null; position: number | null };

/**
 * Applies saved assignments to the day's manifest stops. Order: each stop's
 * saved position first, then the manifest's default order (zone, ZIP, name)
 * for stops not placed yet, so new stops land at the end of the run.
 */
export function applyRoutes(stops: Stop[], assignments: RouteAssignment[]): RoutedStop[] {
  const byKey = new Map(assignments.map((a) => [a.stop_key, a]));
  return stops
    .map((s, i) => ({ s, i, a: byKey.get(s.key) }))
    .sort((x, y) => {
      const px = x.a?.position ?? Number.POSITIVE_INFINITY;
      const py = y.a?.position ?? Number.POSITIVE_INFINITY;
      return px - py || x.i - y.i;
    })
    .map(({ s, a }) => ({ ...s, driverId: a?.driver_id ?? null, position: a?.position ?? null }));
}

/** Moves one stop up or down within the list; returns the new order of keys. */
export function moveStop(keys: string[], key: string, direction: "up" | "down"): string[] {
  const i = keys.indexOf(key);
  const j = direction === "up" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= keys.length) return keys;
  const next = [...keys];
  [next[i], next[j]] = [next[j]!, next[i]!];
  return next;
}

/**
 * Google Maps directions through the stops in order (no API key: a plain
 * link the driver opens on their phone). Google allows up to 9 waypoints
 * plus the destination per link, so longer runs are split into legs.
 */
export function mapsLinks(addresses: string[]): string[] {
  const stops = addresses.map((a) => a.trim()).filter(Boolean);
  const links: string[] = [];
  for (let i = 0; i < stops.length; i += 10) {
    const leg = stops.slice(i, i + 10);
    const destination = leg[leg.length - 1]!;
    const waypoints = leg.slice(0, -1);
    const params = new URLSearchParams({ api: "1", destination, travelmode: "driving" });
    if (i > 0) params.set("origin", stops[i - 1]!);
    if (waypoints.length) params.set("waypoints", waypoints.join("|"));
    links.push(`https://www.google.com/maps/dir/?${params.toString()}`);
  }
  return links;
}
