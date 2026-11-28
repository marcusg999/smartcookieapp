import "server-only";

import type Stripe from "stripe";

import { stripe, stripeMockMode } from "@/lib/stripe/server";
import type { createAdminClient } from "@/lib/supabase/admin";

type Admin = ReturnType<typeof createAdminClient>;

/**
 * Switch subscriptions whose price-change notice period has passed to the
 * new Stripe price (Group 2, California ARL). No proration: the new price is
 * charged from the next renewal, which schedule_plan_price_change put at
 * least N days after the notice email.
 */
export async function applyDuePriceChanges(admin: Admin): Promise<{ applied: number; failed: number }> {
  const { data: due } = await admin.rpc("due_price_changes");
  let applied = 0;
  let failed = 0;
  for (const row of (due ?? []) as {
    subscription_id: string;
    stripe_subscription_id: string;
    pending_price_id: string;
  }[]) {
    try {
      if (!stripeMockMode()) {
        const sub = await stripe().subscriptions.retrieve(row.stripe_subscription_id);
        const item = sub.items.data[0];
        if (!item) throw new Error("subscription has no items");
        if (item.price.id !== row.pending_price_id) {
          await stripe().subscriptions.update(
            row.stripe_subscription_id,
            { items: [{ id: item.id, price: row.pending_price_id }], proration_behavior: "none" },
            { idempotencyKey: `price-change:${row.subscription_id}:${row.pending_price_id}` },
          );
        }
      }
      await admin.rpc("mark_price_change_applied", {
        p_subscription: row.subscription_id,
        p_price_id: row.pending_price_id,
      });
      applied++;
    } catch (error) {
      console.error("applying a price change failed", {
        subscription: row.subscription_id,
        message: (error as Error).message,
      });
      failed++;
    }
  }
  return { applied, failed };
}

/**
 * Charge auto-filled plan orders that still owe money (delivery fee or
 * extras) to the plan's saved card, off-session. One attempt per order: if
 * the card needs the customer (3D Secure) or is declined, the order keeps its
 * "Pay now" button and the family gets the payment reminder email.
 */
export async function chargeAutofilledOrders(admin: Admin): Promise<{ charged: number; needsCustomer: number }> {
  const { data: rows } = await admin.rpc("autofill_orders_to_charge");
  let charged = 0;
  let needsCustomer = 0;
  for (const o of (rows ?? []) as {
    order_id: string;
    household_id: string;
    amount_cents: number;
    currency: string;
    stripe_subscription_id: string;
  }[]) {
    // Claim it first so overlapping runs never charge twice.
    const { data: claimed } = await admin
      .from("orders")
      .update({ auto_charge_attempted_at: new Date().toISOString() })
      .eq("id", o.order_id)
      .is("auto_charge_attempted_at", null)
      .select("id, order_number, payment_version")
      .maybeSingle();
    if (!claimed) continue;
    if (stripeMockMode()) {
      // Mock mode (local/CI/demo): no card to charge; the family can still use "Pay now".
      continue;
    }
    let paymentIntent: Stripe.PaymentIntent | null = null;
    try {
      const sub = await stripe().subscriptions.retrieve(o.stripe_subscription_id, {
        expand: ["default_payment_method", "customer"],
      });
      const customer = sub.customer as Stripe.Customer;
      const pm =
        (typeof sub.default_payment_method === "string"
          ? sub.default_payment_method
          : sub.default_payment_method?.id) ??
        (typeof customer.invoice_settings?.default_payment_method === "string"
          ? customer.invoice_settings.default_payment_method
          : customer.invoice_settings?.default_payment_method?.id);
      if (!pm) throw new Error("no saved card on the plan");
      paymentIntent = await stripe().paymentIntents.create(
        {
          amount: o.amount_cents,
          currency: o.currency,
          customer: customer.id,
          payment_method: pm,
          off_session: true,
          confirm: true,
          description: `Smart Cookie order ${claimed.order_number} (plan extras)`,
          metadata: {
            order_id: o.order_id,
            order_number: claimed.order_number as string,
            household_id: o.household_id,
            payment_version: String(claimed.payment_version),
            kind: "charge",
          },
        },
        { idempotencyKey: `order:${o.order_id}:v${claimed.payment_version}:autofill` },
      );
    } catch (error) {
      const err = error as Stripe.errors.StripeError & { payment_intent?: Stripe.PaymentIntent };
      paymentIntent = err.payment_intent ?? null;
      needsCustomer++;
      if (paymentIntent?.id) {
        await admin.rpc("stripe_record_payment_intent", {
          p_order: o.order_id,
          p_payment_intent: paymentIntent.id,
          p_kind: "charge",
          p_amount: o.amount_cents,
          p_currency: o.currency,
        });
        await admin.rpc("stripe_payment_failed", {
          p_payment_intent: paymentIntent.id,
          p_error: err.code ?? err.message,
          p_requires_action: err.code === "authentication_required",
        });
      }
      const to = await householdEmail(admin, o.household_id);
      if (to)
        await admin.rpc("queue_email", {
          p_template: "payment_reminder",
          p_to: to,
          p_payload: { order_id: o.order_id },
          p_dedupe: `autofill_charge_failed:${o.order_id}`,
          p_household: o.household_id,
          p_org: null,
          p_user: null,
        });
      continue;
    }
    await admin.rpc("stripe_record_payment_intent", {
      p_order: o.order_id,
      p_payment_intent: paymentIntent.id,
      p_kind: "charge",
      p_amount: o.amount_cents,
      p_currency: o.currency,
    });
    if (paymentIntent.status === "succeeded") {
      await admin.rpc("stripe_payment_succeeded", {
        p_payment_intent: paymentIntent.id,
        p_amount_received: paymentIntent.amount_received,
      });
      charged++;
    }
  }
  return { charged, needsCustomer };
}

async function householdEmail(admin: Admin, householdId: string): Promise<string | null> {
  const { data: hh } = await admin.from("households").select("primary_user_id").eq("id", householdId).maybeSingle();
  if (!hh?.primary_user_id) return null;
  const { data } = await admin.auth.admin.getUserById(hh.primary_user_id as string);
  return data?.user?.email ?? null;
}
