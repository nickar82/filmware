// Flickhoney license proxy (optional) - Cloudflare Worker, free plan is enough.
// Use it only if browsers block direct calls to Lemon Squeezy's License API.
// Deploy: Cloudflare dashboard > Workers & Pages > Create > Worker > paste this > Deploy.
// Then set PRO.LICENSE_API in js/config.js to  https://<your-worker>.workers.dev
const ALLOWED = ["https://flickhoney.com", "https://www.flickhoney.com", "https://films.nickar82.com", "https://nickar82.github.io"];

export default {
  async fetch(req) {
    const origin = req.headers.get("Origin") || "";
    const cors = {
      "Access-Control-Allow-Origin": ALLOWED.includes(origin) ? origin : ALLOWED[0],
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Accept, Content-Type",
      "Vary": "Origin"
    };
    if (req.method === "OPTIONS") return new Response(null, { headers: cors });
    const action = new URL(req.url).pathname.match(/(activate|validate|deactivate)\/?$/);
    if (req.method !== "POST" || !action) return new Response("Not found", { status: 404, headers: cors });
    const r = await fetch("https://api.lemonsqueezy.com/v1/licenses/" + action[1], {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded" },
      body: await req.text()
    });
    return new Response(await r.text(), { status: r.status, headers: { ...cors, "Content-Type": "application/json" } });
  }
};
