/**
 * Urban Industries — Contact form handler
 * Cloudflare Pages Function · POST /api/contact
 *
 * Handles inbound form submissions from every landing page.
 * Routes to the right inbox by product. Sends via Resend.
 * Captures UTM + GCLID attribution. Returns JSON.
 *
 * Environment variables required (set in Cloudflare Pages → Settings → Environment variables):
 *   RESEND_API_KEY   — get from resend.com/api-keys (production env only)
 *   FROM_EMAIL       — verified sender, e.g. "noreply@urbanindustries.com"
 *   NOTIFY_FALLBACK  — optional catch-all address if routing fails (e.g. "info@urbanindustries.com")
 *
 * Deploy: commit this file to the repo at /functions/api/contact.js and push.
 * Cloudflare Pages auto-discovers it and exposes it at https://your-domain/api/contact.
 */

// ---------- Config ----------
// Map the product dropdown value to the inbox that should get notified.
// Update these emails as the client finalises routing.
const ROUTING = {
  "sips":        ["sales@urbanindustries.com"],
  "enclosures":  ["sales@urbanindustries.com"],
  "covers":      ["sales@urbanindustries.com"],
  "awnings":     ["sales@urbanindustries.com"],
  "bulk-bags":   ["sales@urbanindustries.com", "custservice@urbanindustries.com"],
  "custom":      ["custservice@urbanindustries.com"],
  "career":      ["info@urbanindustries.com"],
  "general":     ["info@urbanindustries.com"],
};

// Map ICP (populated from page path) to a human-readable label in the email.
const ICP_LABELS = {
  "gc-commercial":        "GC · Commercial SIPs (ICP 01)",
  "gc-residential":       "Custom home builder · SIPs (ICP 01)",
  "homeowner-sips":       "Homeowner · ADU/addition SIPs (ICP 02)",
  "homeowner-sunroom":    "Homeowner · Sunroom (ICP 03)",
  "homeowner-cover":      "Homeowner · Patio cover (ICP 03)",
  "homeowner-awning":     "Homeowner · Awning (ICP 03)",
  "landscape-supplier":   "Landscape supplier · Bulk bags (ICP 04)",
  "unknown":              "Unclassified",
};

// ---------- Handler ----------
export async function onRequestPost(context) {
  const { request, env } = context;
  const headers = { "Content-Type": "application/json" };

  try {
    const body = await request.json();

    // 1. Honeypot — bots fill hidden "website" field; humans don't
    if (body.website && body.website.length > 0) {
      return json({ ok: true }, 200); // silently succeed so bot doesn't retry
    }

    // 2. Validate required fields
    const name = str(body.name);
    const email = str(body.email);
    const consent = !!body.consent;
    const product = str(body.product || "general");
    const message = str(body.message);

    if (!name || !email || !consent) {
      return json({ error: "Missing required fields (name, email, consent)." }, 400);
    }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      return json({ error: "Invalid email address." }, 400);
    }

    // 3. Determine recipients
    const to = ROUTING[product] || ROUTING["general"];
    const icp = str(body.icp || "unknown");
    const icpLabel = ICP_LABELS[icp] || icp;

    // 4. Collect attribution
    const attribution = {
      utm_source:   str(body.utm_source),
      utm_medium:   str(body.utm_medium),
      utm_campaign: str(body.utm_campaign),
      utm_term:     str(body.utm_term),
      utm_content:  str(body.utm_content),
      gclid:        str(body.gclid),
      page_url:     str(body.page_url),
      referrer:     str(body.referrer),
    };

    // 5. Build HTML email for the internal recipient
    const subject = `[${product.toUpperCase()}] ${name}${attribution.utm_campaign ? " · " + attribution.utm_campaign : ""}`;
    const internalHtml = buildInternalEmail({
      name, email, product, icpLabel, message, attribution,
      phone:   str(body.phone),
      company: str(body.company),
    });

    // 6. Send via Resend
    const resendKey = env.RESEND_API_KEY;
    const fromEmail = env.FROM_EMAIL || "Urban Industries Website <noreply@urbanindustries.com>";
    if (!resendKey) {
      return json({ error: "Email service not configured. Please call 800-537-2807." }, 500);
    }

    const send = (payload) => fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${resendKey}`,
        "Content-Type":  "application/json",
      },
      body: JSON.stringify(payload),
    });

    // Internal notification
    const notifyRes = await send({
      from:     fromEmail,
      to:       to,
      reply_to: email,
      subject:  subject,
      html:     internalHtml,
      text:     htmlToText(internalHtml),
    });

    if (!notifyRes.ok) {
      const errBody = await notifyRes.text();
      console.error("Resend internal send failed:", errBody);
      // Try fallback if configured
      if (env.NOTIFY_FALLBACK) {
        await send({
          from: fromEmail, to: [env.NOTIFY_FALLBACK], reply_to: email,
          subject: "[FALLBACK] " + subject, html: internalHtml,
        });
      }
      return json({ error: "We couldn't send your message. Please call 800-537-2807." }, 502);
    }

    // 7. Autoresponder to the user (best-effort — don't fail the form if it fails)
    try {
      await send({
        from:    fromEmail,
        to:      [email],
        subject: "We received your request — Urban Industries",
        html:    buildAutoresponderEmail({ name, product }),
      });
    } catch (e) {
      console.warn("Autoresponder failed (non-fatal):", e);
    }

    return json({ ok: true, message: "Thanks — we'll be in touch within one business day." }, 200);

  } catch (err) {
    console.error("Unhandled error in /api/contact:", err);
    return json({ error: "Server error. Please call 800-537-2807 or email info@urbanindustries.com." }, 500);
  }
}

// ---------- Helpers ----------
function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function str(v) {
  if (v == null) return "";
  return String(v).slice(0, 5000).trim(); // cap to prevent abuse
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
}

function buildInternalEmail({ name, email, phone, company, product, icpLabel, message, attribution }) {
  const row = (label, value) => `
    <tr>
      <td style="padding:6px 12px 6px 0;color:#64748B;font-weight:600;white-space:nowrap;vertical-align:top;">${esc(label)}</td>
      <td style="padding:6px 0;color:#0F172A;">${esc(value || "—")}</td>
    </tr>`;

  return `
  <!doctype html><html><body style="margin:0;padding:24px;background:#F8FAFC;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0F172A;">
    <div style="max-width:640px;margin:0 auto;background:#FFFFFF;border:1px solid #E2E8F0;border-radius:12px;overflow:hidden;">
      <div style="background:#0F172A;padding:20px 28px;color:#FFFFFF;">
        <div style="font-size:11px;letter-spacing:.15em;font-weight:700;color:#EA580C;text-transform:uppercase;">Urban Industries Website</div>
        <div style="font-size:20px;font-weight:700;margin-top:4px;">New ${esc(product)} inquiry</div>
        <div style="font-size:13px;color:#CBD5E1;margin-top:4px;">${esc(icpLabel)}</div>
      </div>
      <div style="padding:24px 28px;">
        <h3 style="margin:0 0 12px;font-size:14px;color:#475569;text-transform:uppercase;letter-spacing:.1em;">Contact</h3>
        <table style="width:100%;border-collapse:collapse;font-size:14px;">
          ${row("Name", name)}
          ${row("Email", email)}
          ${row("Phone", phone)}
          ${row("Company", company)}
          ${row("Product", product)}
          ${row("ICP", icpLabel)}
        </table>

        <h3 style="margin:28px 0 12px;font-size:14px;color:#475569;text-transform:uppercase;letter-spacing:.1em;">Message</h3>
        <div style="font-size:14px;line-height:1.6;color:#0F172A;white-space:pre-wrap;">${esc(message || "—")}</div>

        <h3 style="margin:28px 0 12px;font-size:14px;color:#475569;text-transform:uppercase;letter-spacing:.1em;">Attribution</h3>
        <table style="width:100%;border-collapse:collapse;font-size:13px;">
          ${row("Source", attribution.utm_source)}
          ${row("Medium", attribution.utm_medium)}
          ${row("Campaign", attribution.utm_campaign)}
          ${row("Ad variant", attribution.utm_content)}
          ${row("Keyword", attribution.utm_term)}
          ${row("GCLID", attribution.gclid)}
          ${row("Page", attribution.page_url)}
          ${row("Referrer", attribution.referrer)}
        </table>

        <div style="margin-top:28px;padding-top:16px;border-top:1px solid #E2E8F0;font-size:12px;color:#94A3B8;">
          Reply to this email to contact ${esc(name)} directly. Their address is in the Reply-To header.
        </div>
      </div>
    </div>
  </body></html>`;
}

function buildAutoresponderEmail({ name, product }) {
  const firstName = name.split(/\s+/)[0] || "there";
  const productLabel = {
    "sips":       "SIPs / Structural Insulated Panels",
    "enclosures": "sunroom / enclosure",
    "covers":     "patio cover",
    "awnings":    "awning",
    "bulk-bags":  "bulk bags",
    "custom":     "custom fabrication",
    "career":     "career",
  }[product] || "inquiry";

  return `
  <!doctype html><html><body style="margin:0;padding:24px;background:#F8FAFC;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0F172A;">
    <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #E2E8F0;border-radius:12px;overflow:hidden;">
      <div style="background:#0F172A;padding:20px 28px;color:#FFFFFF;">
        <div style="font-size:11px;letter-spacing:.15em;font-weight:700;color:#EA580C;text-transform:uppercase;">Urban Industries</div>
        <div style="font-size:20px;font-weight:700;margin-top:4px;">We got your message.</div>
      </div>
      <div style="padding:28px;font-size:15px;line-height:1.6;color:#0F172A;">
        <p style="margin:0 0 16px;">Hi ${esc(firstName)},</p>
        <p style="margin:0 0 16px;">Thanks for reaching out about ${esc(productLabel)}. A member of our team will get back to you within one business day.</p>
        <p style="margin:0 0 16px;">If your project is urgent, call us at <a href="tel:8005372807" style="color:#EA580C;font-weight:600;">800-537-2807</a> (Mon-Fri, 8am-5pm EST).</p>
        <p style="margin:0;color:#64748B;">— The Urban Industries team<br>525 King Ave., Galion, Ohio · Made here since 1949</p>
      </div>
    </div>
  </body></html>`;
}

function htmlToText(html) {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"')
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

// Allow CORS preflight if ever called cross-origin (safe no-op when same-origin)
export async function onRequestOptions() {
  return new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin":  "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Max-Age":       "86400",
    },
  });
}
