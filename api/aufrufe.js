// ------------------------------------------------------------------
// Aufrufe der Kundenmappen, nur für B_77.
//   GET /intern/aufrufe  (Rewrite in vercel.json → /api/aufrufe)
// Die Middleware legt bei jedem Seitenaufruf eine kleine Datei im privaten
// Blob-Speicher ab (siehe middleware.js, „Aufruf-Protokoll“). Diese Seite
// listet sie auf. Zugang nur mit dem Cookie der Mappe „intern“ (Passwort,
// gesetzt über api/kunden-login.js). Direkter Aufruf von /api/aufrufe ohne
// Cookie wird abgewiesen.
// ENV: BLOB_READ_WRITE_TOKEN, optional KUNDEN_GATE_SECRET
// ------------------------------------------------------------------
const crypto = require("node:crypto");

const GEHEIMNIS_VORGABE = "7f1f28758c75025a389167d072aee239be7013f0fa02ef5b0506068b371fcee4";
const SEITEN = { "absatz-2027": "Mahlo · Absatz 2027" };

const sha256 = (t) => crypto.createHash("sha256").update(String(t), "utf8").digest("hex");
const esc = (t) => String(t == null ? "" : t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function keks(kopf, name) {
  for (const teil of String(kopf || "").split(";")) {
    const i = teil.indexOf("=");
    if (i > 0 && teil.slice(0, i).trim() === name) return teil.slice(i + 1).trim();
  }
  return "";
}

function gleich(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

async function alleAufrufe(token) {
  const storeId = token.split("_")[3] || "";
  const liste = [];
  let cursor = "";
  for (let runde = 0; runde < 20; runde++) {
    const q = new URLSearchParams({ prefix: "aufrufe/", limit: "1000" });
    if (cursor) q.set("cursor", cursor);
    const r = await fetch("https://vercel.com/api/blob?" + q.toString(), {
      headers: { authorization: `Bearer ${token}`, "x-api-version": "13", "x-vercel-blob-store-id": storeId },
      signal: AbortSignal.timeout(8000)
    });
    if (!r.ok) throw new Error("Blob-Liste: " + r.status);
    const d = await r.json();
    for (const b of d.blobs || []) liste.push(b);
    if (!d.hasMore || !d.cursor) break;
    cursor = d.cursor;
  }
  return liste.map((b) => {
    const m = /^aufrufe\/([a-z0-9-]+)\/[^_]+_([a-z]+)_([A-Z]{2})/.exec(b.pathname || "");
    return {
      zeit: new Date(b.uploadedAt),
      seite: m ? (SEITEN[m[1]] || m[1]) : "unbekannt",
      geraet: m ? m[2] : "",
      land: m ? m[3] : ""
    };
  }).filter((a) => !isNaN(a.zeit)).sort((a, b) => b.zeit - a.zeit);
}

const berlin = (d, opt) => d.toLocaleString("de-DE", { timeZone: "Europe/Berlin", ...opt });
const GERAET = { computer: "Computer", mobil: "Mobil", tablet: "Tablet" };

function seite(aufrufe, hinweis) {
  const jetzt = Date.now();
  const sieben = aufrufe.filter((a) => jetzt - a.zeit < 7 * 864e5).length;
  const tage = new Map();
  for (const a of aufrufe) {
    const k = berlin(a.zeit, { weekday: "short", day: "2-digit", month: "2-digit", year: "numeric" });
    tage.set(k, (tage.get(k) || 0) + 1);
  }
  const zeilen = aufrufe.map((a) => `<tr><td>${esc(berlin(a.zeit, { day: "2-digit", month: "2-digit", year: "numeric" }))}</td><td class="num">${esc(berlin(a.zeit, { hour: "2-digit", minute: "2-digit" }))}</td><td>${esc(a.seite)}</td><td>${esc(GERAET[a.geraet] || a.geraet)}</td><td>${esc(a.land)}</td></tr>`).join("");
  const tagZeilen = [...tage.entries()].map(([k, n]) => `<li><span>${esc(k)}</span><b>${n}</b></li>`).join("");
  return `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>Aufrufe · B_77 intern</title>
<style>
:root{--bg:#131311;--card:#1d1d1a;--ink:#F1ECE4;--mut:#ABA69D;--line:rgba(241,236,228,.12);--neon:#E5FF00}
*{box-sizing:border-box;margin:0;padding:0}
body{background:var(--bg);color:var(--ink);font:15px/1.5 -apple-system,system-ui,'Segoe UI',sans-serif;-webkit-font-smoothing:antialiased}
.w{max-width:960px;margin:0 auto;padding:48px max(16px,env(safe-area-inset-left,0px)) 64px max(16px,env(safe-area-inset-right,0px))}
.marke{font-weight:900;letter-spacing:-.05em;font-size:24px}
h1{font-size:clamp(28px,4vw,42px);font-weight:800;letter-spacing:-.03em;margin-top:18px}
.k{font-family:ui-monospace,'SF Mono',Menlo,monospace;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:var(--mut)}
.zahlen{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin-top:28px}
.zahlen div{background:var(--card);border-radius:16px;padding:18px 20px}
.zahlen b{display:block;font-size:34px;font-weight:800;margin-top:4px;font-variant-numeric:tabular-nums}
.zahlen div:first-child b{color:var(--neon)}
.raster{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,1fr);gap:24px;margin-top:32px;align-items:start}
.tab{overflow-x:auto;background:var(--card);border-radius:16px;padding:6px 18px 10px}
table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}
th{text-align:left;padding:12px 10px 8px 0;border-bottom:1px solid var(--line)}
td{padding:10px 10px 10px 0;border-bottom:1px solid var(--line);white-space:nowrap}
tr:last-child td{border-bottom:none}
.tage{list-style:none;background:var(--card);border-radius:16px;padding:10px 18px}
.tage li{display:flex;justify-content:space-between;padding:9px 0;border-bottom:1px solid var(--line);font-variant-numeric:tabular-nums}
.tage li:last-child{border-bottom:none}
.leer{color:var(--mut);padding:18px 0}
.hinweis{margin-top:28px;color:var(--mut);font-size:13px;max-width:70ch}
@media(max-width:760px){.raster{grid-template-columns:1fr}.zahlen{grid-template-columns:1fr 1fr 1fr}.zahlen b{font-size:26px}}
</style></head><body><main class="w">
<p class="marke">B_77</p>
<p class="k" style="margin-top:22px">Intern · Kundenmappen</p>
<h1>Aufrufe</h1>
${hinweis ? `<p class="hinweis">${esc(hinweis)}</p>` : ""}
<div class="zahlen">
  <div><span class="k">Gesamt</span><b>${aufrufe.length}</b></div>
  <div><span class="k">Letzte 7 Tage</span><b>${sieben}</b></div>
  <div><span class="k">Zuletzt</span><b style="font-size:18px;margin-top:10px">${aufrufe[0] ? esc(berlin(aufrufe[0].zeit, { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })) : "noch keiner"}</b></div>
</div>
<div class="raster">
  <div class="tab"><table><thead><tr><th class="k">Datum</th><th class="k">Uhrzeit</th><th class="k">Seite</th><th class="k">Gerät</th><th class="k">Land</th></tr></thead>
  <tbody>${zeilen || `<tr><td colspan="5" class="leer">Noch keine Aufrufe.</td></tr>`}</tbody></table></div>
  <div><p class="k" style="margin-bottom:10px">Je Tag</p><ul class="tage">${tagZeilen || `<li class="leer">Noch keine Aufrufe.</li>`}</ul></div>
</div>
<p class="hinweis">Gezählt wird jedes Öffnen von b77.de/mahlo/absatz-2027 nach Eingabe des Mappen-Passworts, auch Ihre eigenen. Gespeichert sind nur Zeit, grobe Geräteart und Land, keine IP-Adresse und kein Name. Zeiten in deutscher Zeit. Neu laden zeigt den aktuellen Stand.</p>
</main></body></html>`;
}

module.exports = async function handler(req, res) {
  res.setHeader("cache-control", "no-store");
  res.setHeader("x-robots-tag", "noindex, nofollow");
  const soll = sha256(`${process.env.KUNDEN_GATE_SECRET || GEHEIMNIS_VORGABE}:intern`);
  if (!gleich(keks(req.headers.cookie, "b77_kunde_intern"), soll)) {
    return res.status(401).send("Nicht angemeldet.");
  }
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (!token) {
    res.setHeader("content-type", "text/html; charset=utf-8");
    return res.status(200).send(seite([], "Der Speicher ist nicht verbunden (BLOB_READ_WRITE_TOKEN fehlt)."));
  }
  try {
    const aufrufe = await alleAufrufe(token);
    res.setHeader("content-type", "text/html; charset=utf-8");
    return res.status(200).send(seite(aufrufe));
  } catch (e) {
    console.log(JSON.stringify({ ereignis: "aufrufe-liste-fehler", nachricht: String(e && e.message || e).slice(0, 120) }));
    res.setHeader("content-type", "text/html; charset=utf-8");
    return res.status(200).send(seite([], "Die Aufrufe konnten gerade nicht geladen werden. Bitte gleich noch einmal neu laden."));
  }
};
