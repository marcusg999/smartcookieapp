"use client";

import { ArrowDown, ArrowUp } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";

import { addDriver, assignStop, orderStops, removeDriver } from "@/app/admin/(console)/kitchen/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Driver = { id: string; name: string };

/**
 * Per-stop route controls on the manifest (Group 4e): pick the driver, move
 * the stop up or down. Moving swaps it with its neighbour in the list you're
 * looking at (e.g. one driver's run) and saves the whole day's order.
 */
export function StopRouteControls({
  date,
  stopKey,
  name,
  driverId,
  drivers,
  allKeys,
  visibleKeys,
}: {
  date: string;
  stopKey: string;
  name: string;
  driverId: string | null;
  drivers: Driver[];
  allKeys: string[];
  visibleKeys: string[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const at = visibleKeys.indexOf(stopKey);

  const move = (direction: "up" | "down") =>
    start(async () => {
      const neighbour = visibleKeys[direction === "up" ? at - 1 : at + 1];
      if (!neighbour) return;
      const next = [...allKeys];
      const i = next.indexOf(stopKey);
      const j = next.indexOf(neighbour);
      [next[i], next[j]] = [next[j]!, next[i]!];
      const r = await orderStops({ date, keys: next });
      if (!r.ok) return void toast.error(r.message);
      router.refresh();
    });

  return (
    <div className="flex flex-wrap items-center gap-2 print:hidden">
      <label className="text-sm font-semibold">
        <span className="sr-only">Driver for {name}</span>
        <select
          value={driverId ?? ""}
          disabled={pending}
          onChange={(e) =>
            start(async () => {
              const r = await assignStop({ date, stopKey, driverId: e.target.value || null });
              if (!r.ok) return void toast.error(r.message);
              router.refresh();
            })
          }
          className="h-11 rounded-md border-2 border-ink bg-card px-2"
        >
          <option value="">No driver</option>
          {drivers.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
      </label>
      <Button
        type="button"
        size="icon"
        variant="outline"
        disabled={pending || at <= 0}
        onClick={() => move("up")}
        aria-label={`Move ${name} earlier`}
      >
        <ArrowUp aria-hidden="true" />
      </Button>
      <Button
        type="button"
        size="icon"
        variant="outline"
        disabled={pending || at < 0 || at >= visibleKeys.length - 1}
        onClick={() => move("down")}
        aria-label={`Move ${name} later`}
      >
        <ArrowDown aria-hidden="true" />
      </Button>
    </div>
  );
}

/** Add and remove drivers (ops/owner). Drivers don't need an account. */
export function DriversPanel({ drivers }: { drivers: (Driver & { phone: string | null })[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <section aria-labelledby="drivers-h" className="mt-10 rounded-2xl border-2 border-ink bg-paper p-4 print:hidden">
      <h2 id="drivers-h" className="text-xl font-black">
        Drivers
      </h2>
      {drivers.length ? (
        <ul className="mt-2 divide-y divide-ink/20 text-base">
          {drivers.map((d) => (
            <li key={d.id} className="flex items-center justify-between gap-2 py-2">
              <span>
                {d.name}
                {d.phone ? <span className="text-muted-foreground"> · {d.phone}</span> : null}
              </span>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    const r = await removeDriver({ id: d.id });
                    toast[r.ok ? "success" : "error"](r.message ?? "");
                    if (r.ok) router.refresh();
                  })
                }
              >
                Remove
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-base text-muted-foreground">No drivers yet.</p>
      )}
      <form
        className="mt-3 flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const data = new FormData(form);
          start(async () => {
            const r = await addDriver({ name: String(data.get("name") ?? ""), phone: String(data.get("phone") ?? "") });
            if (!r.ok) return void toast.error(r.message);
            toast.success(r.message ?? "Added.");
            form.reset();
            router.refresh();
          });
        }}
      >
        <label className="text-sm font-semibold">
          Name
          <Input name="name" required maxLength={60} className="mt-1" />
        </label>
        <label className="text-sm font-semibold">
          Phone (optional)
          <Input name="phone" type="tel" maxLength={32} className="mt-1" />
        </label>
        <Button type="submit" disabled={pending}>
          Add driver
        </Button>
      </form>
    </section>
  );
}
