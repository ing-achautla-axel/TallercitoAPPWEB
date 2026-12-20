import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

// Portada para "Aprende" del portal Mi Taller. Solo administradores.
// Recibe { url } de YouTube, TikTok o Facebook, obtiene la imagen de portada, la guarda en el
// bucket público "portadas" (las de TikTok y Facebook caducan) y devuelve { ok, plataforma, portada, titulo }.
// Solo visita dominios de esas plataformas (evita que se use para leer otros sitios).

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });

const PAGINAS = ["youtube.com", "youtu.be", "tiktok.com", "facebook.com", "fb.watch"];
const IMAGENES = ["ytimg.com", "tiktokcdn.com", "tiktokcdn-us.com", "ibyteimg.com", "fbcdn.net"];
const dominio = (u: URL, lista: string[]) => lista.some((d) => u.hostname === d || u.hostname.endsWith("." + d));

function plataforma(u: URL) {
  if (dominio(u, ["youtube.com", "youtu.be"])) return "youtube";
  if (dominio(u, ["tiktok.com"])) return "tiktok";
  if (dominio(u, ["facebook.com", "fb.watch"])) return "facebook";
  return "otro";
}
function idYoutube(u: URL) {
  if (u.hostname.endsWith("youtu.be")) return u.pathname.slice(1).split("/")[0];
  if (u.searchParams.get("v")) return u.searchParams.get("v")!;
  const m = u.pathname.match(/\/(shorts|embed|live)\/([A-Za-z0-9_-]{6,20})/);
  return m ? m[2] : "";
}
async function traer(url: string, tope: number, ua?: string) {
  const r = await fetch(url, { redirect: "follow", headers: ua ? { "User-Agent": ua } : {}, signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error("http " + r.status);
  const buf = new Uint8Array(await r.arrayBuffer());
  if (buf.byteLength > tope) throw new Error("grande");
  return { buf, tipo: (r.headers.get("content-type") || "").split(";")[0].trim(), final: new URL(r.url) };
}
const meta = (html: string, prop: string) => {
  const re = new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]*content=["']([^"']+)["']`, "i");
  const m = html.match(re) || html.match(new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name)=["']${prop}["']`, "i"));
  return m ? m[1].replace(/&amp;/g, "&") : "";
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return json({ ok: false, error: "metodo" }, 405);

  const URLB = Deno.env.get("SUPABASE_URL")!;
  const usuario = createClient(URLB, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: req.headers.get("Authorization") || "" } },
    auth: { persistSession: false },
  });
  const { data: admin } = await usuario.rpc("es_admin");
  if (admin !== true) return json({ ok: false, error: "sin_permiso" }, 403);

  let u: URL;
  try {
    const b = await req.json();
    u = new URL(String(b.url || ""));
  } catch { return json({ ok: false, error: "url" }, 400); }
  if (u.protocol !== "https:" || !dominio(u, PAGINAS)) return json({ ok: false, error: "plataforma", plataforma: "otro" });
  const plat = plataforma(u);

  let imagen = "", titulo = "";
  try {
    if (plat === "youtube") {
      const id = idYoutube(u);
      if (!/^[A-Za-z0-9_-]{6,20}$/.test(id)) return json({ ok: false, error: "url", plataforma: plat });
      imagen = `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
      try {
        const o = await traer(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(u.href)}`, 100_000);
        titulo = JSON.parse(new TextDecoder().decode(o.buf)).title || "";
      } catch { /* sin título */ }
    } else if (plat === "tiktok") {
      const o = await traer(`https://www.tiktok.com/oembed?url=${encodeURIComponent(u.href)}`, 200_000);
      const d = JSON.parse(new TextDecoder().decode(o.buf));
      imagen = d.thumbnail_url || ""; titulo = d.title || "";
    } else {
      const p = await traer(u.href, 1_500_000, "facebookexternalhit/1.1");
      if (!dominio(p.final, PAGINAS)) throw new Error("redirige");
      const html = new TextDecoder().decode(p.buf);
      imagen = meta(html, "og:image"); titulo = meta(html, "og:title");
    }
  } catch { /* sin portada: el jefe la sube a mano */ }

  titulo = titulo.slice(0, 100);
  if (!imagen) return json({ ok: true, plataforma: plat, portada: null, titulo });
  try {
    const iu = new URL(imagen);
    if (iu.protocol !== "https:" || !dominio(iu, IMAGENES)) throw new Error("dominio");
    const img = await traer(iu.href, 2_000_000);
    const ext = img.tipo === "image/png" ? "png" : img.tipo === "image/webp" ? "webp" : img.tipo === "image/jpeg" ? "jpg" : "";
    if (!ext) throw new Error("tipo");
    const svc = createClient(URLB, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
    const ruta = `auto/${crypto.randomUUID()}.${ext}`;
    const { error } = await svc.storage.from("portadas").upload(ruta, img.buf, { contentType: img.tipo, upsert: false });
    if (error) throw error;
    const portada = svc.storage.from("portadas").getPublicUrl(ruta).data.publicUrl;
    return json({ ok: true, plataforma: plat, portada, titulo });
  } catch {
    return json({ ok: true, plataforma: plat, portada: null, titulo });
  }
});
