import { describe, expect, it } from "vitest";

import type { Stop } from "./logic";
import { applyRoutes, mapsLinks, moveStop } from "./routes";

const stop = (key: string, address = `${key} St`): Stop => ({
  key,
  kind: "home",
  zone: "Pasadena",
  name: key,
  address,
  zip: "91101",
  notes: "",
  phone: "",
  bags: 1,
  orderIds: [],
  orderNumbers: [],
  delivered: false,
});

describe("delivery routes", () => {
  it("orders stops by saved position, then the manifest order for new stops", () => {
    const routed = applyRoutes(
      [stop("a"), stop("b"), stop("c"), stop("d")],
      [
        { stop_key: "c", driver_id: "d1", position: 0 },
        { stop_key: "a", driver_id: "d1", position: 1 },
        { stop_key: "b", driver_id: "d2", position: null },
      ],
    );
    expect(routed.map((s) => [s.key, s.driverId])).toEqual([
      ["c", "d1"],
      ["a", "d1"],
      ["b", "d2"],
      ["d", null],
    ]);
  });

  it("moves a stop up or down, and ignores moves past either end", () => {
    expect(moveStop(["a", "b", "c"], "b", "up")).toEqual(["b", "a", "c"]);
    expect(moveStop(["a", "b", "c"], "b", "down")).toEqual(["a", "c", "b"]);
    expect(moveStop(["a", "b", "c"], "a", "up")).toEqual(["a", "b", "c"]);
    expect(moveStop(["a", "b", "c"], "x", "up")).toEqual(["a", "b", "c"]);
  });

  it("builds Google Maps links in legs of 10 stops", () => {
    const links = mapsLinks(Array.from({ length: 12 }, (_, i) => `${i + 1} Main St`));
    expect(links).toHaveLength(2);
    const first = new URL(links[0]!);
    expect(first.searchParams.get("destination")).toBe("10 Main St");
    expect(first.searchParams.get("waypoints")?.split("|")).toHaveLength(9);
    const second = new URL(links[1]!);
    expect(second.searchParams.get("origin")).toBe("10 Main St");
    expect(second.searchParams.get("destination")).toBe("12 Main St");
    expect(mapsLinks(["", " "])).toEqual([]);
  });
});
