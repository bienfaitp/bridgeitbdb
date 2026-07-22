// BridgeIT BdB — daily reminder job
// Runs on a schedule (see export config). For every subscriber, finds bills
// due today or in 2 days and sends one summary email via Resend.
import { getStore } from "@netlify/blobs";

const money = (n) => "$" + Math.round(n || 0).toLocaleString("en-US");

function daysUntil(due, now) {
  const dim = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const effDue = Math.min(due, dim); // e.g. "due the 31st" in a 30-day month
  let diff = effDue - now.getDate();
  if (diff < 0) {
    const nextDim = new Date(now.getFullYear(), now.getMonth() + 2, 0).getDate();
    diff = Math.min(due, nextDim) + (dim - now.getDate());
  }
  return diff;
}

function emailHTML(dueToday, dueSoon) {
  const row = (b, urgent) => `
    <tr>
      <td style="padding:10px 0;border-bottom:1px solid #E3DFD3;font-family:Georgia,serif;font-size:16px;color:#1C1B18">${b.name}</td>
      <td style="padding:10px 0;border-bottom:1px solid #E3DFD3;text-align:right;font-family:monospace;font-weight:bold;color:${urgent ? "#A94A38" : "#1C1B18"}">${money(b.amount)}</td>
    </tr>`;
  return `
  <div style="background:#EBE7DC;padding:32px 16px;font-family:-apple-system,Segoe UI,sans-serif">
    <div style="max-width:480px;margin:0 auto;background:#FAF8F1;border-radius:20px;padding:28px">
      <div style="font-family:Georgia,serif;font-size:22px;font-weight:bold;color:#2C5A4E;margin-bottom:4px">BridgeIT BdB</div>
      <div style="font-size:12px;letter-spacing:2px;color:#6E6A61;text-transform:uppercase;margin-bottom:20px">Bill reminders</div>
      ${dueToday.length ? `
        <div style="font-weight:bold;font-size:15px;color:#A94A38;margin:14px 0 4px">Due today</div>
        <table style="width:100%;border-collapse:collapse">${dueToday.map((b) => row(b, true)).join("")}</table>` : ""}
      ${dueSoon.length ? `
        <div style="font-weight:bold;font-size:15px;color:#9C6F2E;margin:18px 0 4px">Due in 2 days</div>
        <table style="width:100%;border-collapse:collapse">${dueSoon.map((b) => row(b, false)).join("")}</table>` : ""}
      <p style="font-size:13px;color:#6E6A61;margin-top:22px;line-height:1.5">
        Paying on time is the single biggest factor in your credit score — you've got this.<br><br>
        To stop these emails, open BdB → Settings → Turn off reminders.
      </p>
    </div>
  </div>`;
}

export default async () => {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.FROM_EMAIL || "BridgeIT BdB <onboarding@resend.dev>";
  if (!apiKey) {
    console.log("RESEND_API_KEY not set — skipping run.");
    return new Response("no key");
  }

  const store = getStore("subscribers");
  const { blobs } = await store.list();
  const now = new Date();
  let sent = 0;

  for (const b of blobs) {
    const sub = await store.get(b.key, { type: "json" });
    if (!sub || !sub.bills?.length) continue;

    const dueToday = sub.bills.filter((x) => daysUntil(x.due, now) === 0);
    const dueSoon = sub.bills.filter((x) => daysUntil(x.due, now) === 2);
    if (!dueToday.length && !dueSoon.length) continue;

    const total = [...dueToday, ...dueSoon].reduce((a, x) => a + x.amount, 0);
    const subject = dueToday.length
      ? `${dueToday.length} bill${dueToday.length > 1 ? "s" : ""} due today — ${money(total)} coming up`
      : `Heads up: ${dueSoon.length} bill${dueSoon.length > 1 ? "s" : ""} due in 2 days`;

    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [sub.email],
        subject,
        html: emailHTML(dueToday, dueSoon),
      }),
    });
    if (r.ok) sent++;
    else console.log("Resend error for", sub.email, await r.text());
  }

  console.log(`Reminder run done — ${sent} email(s) sent.`);
  return new Response(`sent ${sent}`);
};

// 13:00 UTC daily ≈ morning in the Americas. Adjust to taste.
export const config = { schedule: "0 13 * * *" };
