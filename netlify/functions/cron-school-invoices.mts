// Netlify Scheduled Function: School invoices (daily).
// Netlify doesn't read vercel.json, so each scheduled job calls its route
// here with the same bearer secret Vercel Cron would send.
const run = async () => {
  const base = process.env.URL; // set by Netlify to the site's main URL
  const secret = process.env.CRON_SECRET;
  if (!base || !secret) return new Response("CRON_SECRET or URL not set", { status: 500 });
  const res = await fetch(new URL("/api/cron/school-invoices", base), {
    headers: { authorization: `Bearer ${secret}` },
  });
  return new Response(await res.text(), { status: res.status });
};

export default run;

export const config = { schedule: "17 15 * * *" };
