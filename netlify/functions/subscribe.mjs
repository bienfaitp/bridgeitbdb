// BridgeIT BdB — subscribe endpoint
// Receives { email, bills:[{name, amount, due}] } from the app and stores it.
// Also handles { email, action: "unsubscribe" }.
import { getStore } from "@netlify/blobs";

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    },
  });

export default async (req) => {
  if (req.method === "OPTIONS") return json({ ok: true });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);

  let body;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }

  const email = String(body.email || "").trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))
    return json({ error: "Enter a valid email" }, 400);

  const store = getStore("subscribers");

  if (body.action === "unsubscribe") {
    await store.delete(email);
    return json({ ok: true, unsubscribed: true });
  }

  // sanitize bills: max 50, clamp fields
  const bills = (Array.isArray(body.bills) ? body.bills : [])
    .filter((b) => b && b.name && Number(b.due) >= 1)
    .slice(0, 50)
    .map((b) => ({
      name: String(b.name).slice(0, 60),
      amount: Math.max(0, Number(b.amount) || 0),
      due: Math.min(31, Math.max(1, parseInt(b.due, 10) || 1)),
    }));

  if (!bills.length)
    return json({ error: "No bills with amounts to remind about" }, 400);

  await store.setJSON(email, {
    email,
    bills,
    updated: new Date().toISOString(),
  });

  return json({ ok: true, count: bills.length });
};

export const config = { path: "/api/subscribe" };
