import Link from "next/link";

import { KitchenHeader } from "@/components/kitchen/kit";
import { DriversPanel, StopRouteControls } from "@/components/kitchen/route-controls";
import { DeliveredToggle } from "@/components/kitchen/toggles";
import { requireStaffAAL2 } from "@/lib/auth/guards";
import {
  getKitchenSettings,
  getKitchenWeeks,
  getWeekLines,
  getWeekOpsOrders,
  pickKitchenWeek,
} from "@/lib/kitchen/data";
import { cookable, manifest } from "@/lib/kitchen/logic";
import { applyRoutes, mapsLinks, type RouteAssignment } from "@/lib/kitchen/routes";
import { createClient } from "@/lib/supabase/server";
import { formatDay, todayInZone } from "@/lib/time";
import { cn } from "@/lib/utils";

export const metadata = { title: "Delivery manifest" };

/**
 * Delivery manifest (ops/owner): the day's stops with address, notes, phone
 * and bag count. "Mark delivered" works from a phone and emails the family.
 * Group 4e: each stop can have a driver and a place in the run; filter by
 * driver to print their run or open it in Google Maps.
 */
export default async function ManifestPage({ searchParams }: PageProps<"/admin/kitchen/manifest">) {
  await requireStaffAAL2(["ops", "owner"]);
  const [weeks, settings] = await Promise.all([getKitchenWeeks(), getKitchenSettings()]);
  const sp = await searchParams;
  const today = todayInZone("America/Los_Angeles");
  const week = pickKitchenWeek(weeks, typeof sp.week === "string" ? sp.week : undefined, today);
  const days = week?.delivery_dates ?? [];
  const day =
    typeof sp.day === "string" && days.includes(sp.day) ? sp.day : (days.find((d) => d >= today) ?? days[0] ?? "");
  const [lines, orders] = week ? await Promise.all([getWeekLines(week.id), getWeekOpsOrders(week.id)]) : [[], []];
  const supabase = await createClient();
  const [{ data: driverRows }, { data: assignmentRows }] = await Promise.all([
    supabase.from("drivers").select("id, name, phone").eq("is_active", true).order("name"),
    day
      ? supabase.from("route_stops").select("stop_key, driver_id, position").eq("delivery_date", day)
      : Promise.resolve({ data: [] }),
  ]);
  const drivers = (driverRows ?? []) as { id: string; name: string; phone: string | null }[];
  const routed = applyRoutes(
    day ? manifest(orders, cookable(lines, settings), day, settings) : [],
    (assignmentRows ?? []) as RouteAssignment[],
  );
  const driverFilter = typeof sp.driver === "string" ? sp.driver : "";
  const stops = routed.filter((s) =>
    !driverFilter ? true : driverFilter === "none" ? !s.driverId : s.driverId === driverFilter,
  );
  const driverName = new Map(drivers.map((d) => [d.id, d.name]));
  const done = stops.filter((s) => s.delivered).length;
  const links = mapsLinks(stops.filter((s) => !s.delivered).map((s) => s.address));
  const base = week ? `/admin/kitchen/manifest?week=${week.id}&day=${day}` : "";
  return (
    <div className="mx-auto w-full max-w-3xl text-lg">
      <KitchenHeader
        title="Delivery manifest"
        weeks={weeks}
        week={week}
        path="/admin/kitchen/manifest"
        extraQuery={day ? `&day=${day}` : ""}
      />
      {week ? (
        <nav aria-label="Delivery day" className="mb-4 flex flex-wrap gap-2 print:hidden">
          {days.map((d) => (
            <Link
              key={d}
              href={`/admin/kitchen/manifest?week=${week.id}&day=${d}`}
              aria-current={d === day ? "page" : undefined}
              className={cn(
                "min-h-11 rounded-full border-2 border-ink px-4 py-2 font-bold",
                d === day ? "bg-orange shadow-ink-sm" : "bg-paper",
              )}
            >
              {formatDay(d)}
            </Link>
          ))}
        </nav>
      ) : null}
      <p className="mb-4 text-xl font-bold" aria-live="polite">
        {done} of {stops.length} stops delivered
      </p>
      {stops.length === 0 ? <p>No deliveries on this day.</p> : null}
      {week && day ? (
        <nav aria-label="Driver" className="mb-4 flex flex-wrap gap-2 print:hidden">
          {[{ id: "", name: "All stops" }, ...drivers, { id: "none", name: "No driver" }].map((d) => (
            <Link
              key={d.id || "all"}
              href={d.id ? `${base}&driver=${d.id}` : base}
              aria-current={d.id === driverFilter ? "page" : undefined}
              className={cn(
                "min-h-11 rounded-full border-2 border-ink px-4 py-2 text-base font-bold",
                d.id === driverFilter ? "bg-orange shadow-ink-sm" : "bg-paper",
              )}
            >
              {d.name}
            </Link>
          ))}
        </nav>
      ) : null}
      {links.length ? (
        <p className="mb-4 flex flex-wrap gap-2 print:hidden">
          {links.map((href, i) => (
            <a
              key={href}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center rounded-md border-2 border-ink bg-paper px-4 font-bold underline"
            >
              Open in Google Maps{links.length > 1 ? ` (part ${i + 1} of ${links.length})` : ""}
            </a>
          ))}
        </p>
      ) : null}
      <ol className="divide-y-2 divide-ink/15">
        {stops.map((s, n) => (
          <li key={s.key} className="break-inside-avoid py-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xl font-black">
                  <span className="mr-2 inline-flex size-8 items-center justify-center rounded-full bg-ink text-base text-paper">
                    {n + 1}
                  </span>
                  {s.name}
                </p>
                <p>{s.address || "No address on file"}</p>
                {s.notes ? <p className="text-base">Notes: {s.notes}</p> : null}
                <p className="text-base">
                  {s.phone ? (
                    <a href={`tel:${s.phone.replace(/[^\d+]/g, "")}`} className="font-bold underline">
                      {s.phone}
                    </a>
                  ) : (
                    "No phone"
                  )}{" "}
                  · {s.bags} bag{s.bags === 1 ? "" : "s"} · {s.orderNumbers.join(", ")} · {s.zone}
                  {s.driverId ? ` · Driver: ${driverName.get(s.driverId) ?? "removed"}` : ""}
                </p>
              </div>
              <div className="flex flex-col items-end gap-2">
                <DeliveredToggle
                  orderIds={s.orderIds}
                  date={day}
                  delivered={s.delivered}
                  label={`${s.delivered ? "Undo delivered" : "Mark delivered"}: ${s.name}`}
                />
                <StopRouteControls
                  date={day}
                  stopKey={s.key}
                  name={s.name}
                  driverId={s.driverId}
                  drivers={drivers}
                  allKeys={routed.map((r) => r.key)}
                  visibleKeys={stops.map((r) => r.key)}
                />
              </div>
            </div>
          </li>
        ))}
      </ol>
      <DriversPanel drivers={drivers} />
    </div>
  );
}
