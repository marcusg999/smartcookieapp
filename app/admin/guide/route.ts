import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { requireStaffAAL2 } from "@/lib/auth/guards";

/**
 * The owner & staff how-to guide (PDF), for signed-in staff at AAL2 only.
 * Built by `pnpm guides:build`; bundled with this route via
 * outputFileTracingIncludes in next.config.ts.
 */
export async function GET() {
  await requireStaffAAL2();
  const pdf = await readFile(join(process.cwd(), "docs/guides/smart-cookie-owner-guide.pdf"));
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": 'inline; filename="smart-cookie-owner-guide.pdf"',
      "Cache-Control": "private, no-store",
    },
  });
}
