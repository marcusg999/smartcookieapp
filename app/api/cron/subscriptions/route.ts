import { NextResponse } from "next/server";

import { cronAuthorized } from "@/lib/cron/auth";
import { applyDuePriceChanges, chargeAutofilledOrders } from "@/lib/payments/subscription-jobs";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/**
 * Scheduled job (every 15 minutes): applies plan price changes whose notice
 * period has passed, and charges auto-filled plan orders that still owe money.
 */
export async function GET(request: Request) {
  if (!cronAuthorized(request.headers.get("authorization"))) return new NextResponse(null, { status: 401 });
  // Service role: a background job across all subscriptions and orders.
  const admin = createAdminClient();
  const [prices, autofill] = await Promise.all([applyDuePriceChanges(admin), chargeAutofilledOrders(admin)]);
  return NextResponse.json({ prices, autofill });
}
