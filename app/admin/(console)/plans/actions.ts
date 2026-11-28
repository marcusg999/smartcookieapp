"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { adminAction, check, OWNER } from "@/lib/admin/action";
import { slugify } from "@/lib/admin/slug";
import { TAGS } from "@/lib/content/content";
import { archivePrices, createPrice, ensureProduct, planRecurring } from "@/lib/stripe/server";
import { richTextSchema } from "@/lib/validation/rich-text";

const planSchema = z.object({
  id: z.uuid().optional(),
  name: z.string().trim().min(1, "Name the plan.").max(80),
  description_rich: richTextSchema.optional(),
  audience: z.enum(["family", "school"]),
  billing_interval: z.enum(["week", "two_weeks", "month"]),
  meals_per_interval: z.number().int().min(1, "At least one meal.").max(100),
  allowance_unit: z.enum(["per_child", "per_household"]),
  price_cents: z.number().int().min(0).max(1_000_000),
  price_per_extra_meal_cents: z.number().int().min(0).max(100_000).nullable(),
  includes_snacks: z.boolean(),
  snacks_per_interval: z.number().int().min(0).max(100),
  allow_skip: z.boolean(),
  max_skips_per_month: z.number().int().min(0).max(31),
  allow_pause: z.boolean(),
  rollover_unused: z.boolean(),
  max_rollover: z.number().int().min(0).max(100),
  auto_fill_strategy: z.enum(["favorites", "chefs_choice", "none"]),
  min_commitment_intervals: z.number().int().min(0).max(52),
  trial_intervals: z.number().int().min(0).max(12),
  is_active: z.boolean(),
  // When the price changes and the plan has subscribers:
  existing_subscribers: z.enum(["keep_old_price", "move_at_renewal"]).default("keep_old_price"),
});

export type PlanInput = z.input<typeof planSchema>;

/** Save a plan and sync it to Stripe. Always needs a fresh step-up ("changing plans", CLAUDE.md §5.5). */
export async function savePlan(input: PlanInput) {
  return adminAction(
    { roles: OWNER, stepUp: true, action: "plan.saved", schema: planSchema, input, revalidate: [TAGS.content] },
    async (data, { supabase }) => {
      const { id: planId, existing_subscribers, ...fields } = data;
      const existing = planId
        ? check(
            await supabase
              .from("plans")
              .select("id, price_cents, billing_interval, stripe_product_id, stripe_price_id, currency")
              .eq("id", planId)
              .single(),
          )
        : null;
      const row = { ...fields, description_rich: fields.description_rich ?? null };

      const priceChanged =
        !existing ||
        existing.price_cents !== data.price_cents ||
        existing.billing_interval !== data.billing_interval ||
        !existing.stripe_price_id;
      const newPrice = async (planIdForMeta: string, productId?: string | null) => {
        const product = await ensureProduct({ productId, name: data.name, metadata: { plan_id: planIdForMeta } });
        const price = await createPrice({
          productId: product,
          unitAmount: data.price_cents,
          currency: existing?.currency ?? "usd",
          recurring: planRecurring(data.billing_interval),
          metadata: { plan_id: planIdForMeta },
        });
        return { stripe_product_id: product, stripe_price_id: price };
      };

      let id: string;
      let priceId: string | null = null;
      let stripeWarning = false;
      if (existing) {
        id = existing.id;
        // Stripe first, then one update with the amount and the matching price id.
        const stripeIds = priceChanged ? await newPrice(id, existing.stripe_product_id) : {};
        check(
          await supabase
            .from("plans")
            .update({ ...row, ...stripeIds })
            .eq("id", id),
        );
        if (priceChanged) {
          priceId = (stripeIds as { stripe_price_id: string }).stripe_price_id;
          await archivePrices([existing.stripe_price_id]);
        }
      } else {
        let slug = slugify(data.name).slice(0, 80);
        const { data: taken } = await supabase.from("plans").select("slug").like("slug", `${slug}%`);
        const used = new Set((taken ?? []).map((t) => t.slug));
        if (used.has(slug)) {
          let n = 2;
          while (used.has(`${slug}-${n}`)) n++;
          slug = `${slug}-${n}`;
        }
        id = (
          check(
            await supabase
              .from("plans")
              .insert({ ...row, slug })
              .select("id")
              .single(),
          ) as { id: string }
        ).id;
        try {
          const stripeIds = await newPrice(id);
          check(await supabase.from("plans").update(stripeIds).eq("id", id));
        } catch (error) {
          console.error("stripe sync failed for new plan", { id, error: (error as Error).message });
          stripeWarning = true;
        }
      }

      // California ARL: existing subscribers are emailed now, and the new price
      // only applies at their first renewal at least N days away (Settings → Email).
      // The daily subscriptions job switches them in Stripe then.
      let moved = 0;
      if (existing && priceId && existing_subscribers === "move_at_renewal") {
        moved = check(
          await supabase.rpc("schedule_plan_price_change", {
            p_plan: id,
            p_price_id: priceId,
            p_old_cents: existing.price_cents as number,
            p_new_cents: data.price_cents,
          }),
        ) as number;
      }
      revalidatePath("/admin/plans");
      const message = stripeWarning
        ? "Plan created, but the payment system didn't update. Save again to retry."
        : !priceChanged
          ? "Plan saved."
          : existing
            ? existing_subscribers === "move_at_renewal"
              ? `Saved. ${moved} subscriber(s) were emailed about the new price. It applies at each one's first renewal after the notice period.`
              : "Saved. New sign-ups get the new price; existing subscribers keep their old price."
            : "Plan created.";
      return { auditEntity: { type: "plan", id }, result: { ok: true, data: { id }, message } };
    },
  );
}
