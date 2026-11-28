"use client";

import { Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { saveMenuItemIngredients } from "../actions";

const UNITS = ["g", "kg", "ml", "l", "oz", "lb", "each", "cup", "tbsp", "tsp"] as const;
type Unit = (typeof UNITS)[number];
type Row = { name: string; unit: Unit; quantity: string };

/**
 * Ingredients per portion, for the cook list's ingredient roll-up (Group 3d).
 * Separate from the free-text ingredients families see.
 */
export function IngredientsEditor({
  menuItemId,
  initial,
  known,
}: {
  menuItemId: string;
  initial: { name: string; unit: string; quantity: number }[];
  known: string[];
}) {
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>(
    initial.map((r) => ({
      name: r.name,
      unit: (UNITS as readonly string[]).includes(r.unit) ? (r.unit as Unit) : "g",
      quantity: String(r.quantity),
    })),
  );
  const [pending, start] = useTransition();
  const set = (i: number, patch: Partial<Row>) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  const save = () =>
    start(async () => {
      const r = await saveMenuItemIngredients({
        menuItemId,
        rows: rows
          .filter((x) => x.name.trim())
          .map((x) => ({ name: x.name, unit: x.unit, quantity: Number(x.quantity) })),
      });
      if (!r.ok) return void toast.error(r.message);
      toast.success(r.message ?? "Saved.");
      router.refresh();
    });

  return (
    <section aria-labelledby="ing-h" className="mt-8 space-y-3 rounded-2xl border-2 border-ink bg-paper p-5">
      <div>
        <h2 id="ing-h" className="font-display text-xl font-bold">
          Ingredients for the cook list
        </h2>
        <p className="text-sm text-muted-foreground">
          Amounts for <b>one portion</b>. The cook list multiplies them by the meals ordered to make the week&apos;s
          shopping list. Families don&apos;t see this.
        </p>
      </div>
      <datalist id="known-ingredients">
        {known.map((k) => (
          <option key={k} value={k} />
        ))}
      </datalist>
      {rows.length ? (
        <ul className="space-y-2">
          {rows.map((r, i) => (
            <li key={i} className="grid grid-cols-[1fr_6rem_6rem_auto] items-end gap-2">
              <label className="text-sm font-semibold">
                <span className={i ? "sr-only" : undefined}>Ingredient</span>
                <Input
                  list="known-ingredients"
                  value={r.name}
                  maxLength={80}
                  onChange={(e) => set(i, { name: e.target.value })}
                />
              </label>
              <label className="text-sm font-semibold">
                <span className={i ? "sr-only" : undefined}>Amount</span>
                <Input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  value={r.quantity}
                  onChange={(e) => set(i, { quantity: e.target.value })}
                />
              </label>
              <label className="text-sm font-semibold">
                <span className={i ? "sr-only" : undefined}>Unit</span>
                <select
                  value={r.unit}
                  onChange={(e) => set(i, { unit: e.target.value as Unit })}
                  className="h-10 w-full rounded-md border-2 border-ink bg-card px-2"
                >
                  {UNITS.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </label>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))}
                aria-label={`Remove ${r.name || "ingredient"}`}
              >
                <Trash2 aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm">No ingredients yet.</p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={() => setRows((rs) => [...rs, { name: "", unit: "g", quantity: "" }])}
        >
          <Plus aria-hidden="true" /> Add ingredient
        </Button>
        <Button type="button" onClick={save} disabled={pending}>
          Save ingredients
        </Button>
      </div>
    </section>
  );
}
