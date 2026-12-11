import { cors, json } from "../_shared/cors.ts";
import { embed } from "../_shared/embed.ts";
import { userClient } from "../_shared/client.ts";

function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

async function scrapeUrl(url: string): Promise<{ text: string; title?: string; via: string }> {
  const fcKey = Deno.env.get("FIRECRAWL_API_KEY")?.trim();
  if (fcKey) {
    for (const endpoint of [
      "https://api.firecrawl.dev/v2/scrape",
      "https://api.firecrawl.dev/v1/scrape",
    ]) {
      try {
        const res = await fetch(endpoint, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${fcKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            url,
            formats: ["markdown"],
            onlyMainContent: true,
          }),
        });
        if (res.ok) {
          const payload = await res.json();
          const md = payload?.data?.markdown;
          if (typeof md === "string" && md.trim().length >= 50) {
            return {
              text: md.trim(),
              title: payload?.data?.metadata?.title,
              via: "firecrawl",
            };
          }
        }
      } catch {
        // fallback
      }
    }
  }

  const res = await fetch(url, {
    headers: { "User-Agent": "MasteryDuelBot/1.0" },
  });
  if (!res.ok) {
    throw new Error(`No se pudo descargar la URL (${res.status})`);
  }
  const html = await res.text();
  const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
  return {
    text: stripHtml(html),
    title: titleMatch?.[1]?.trim(),
    via: "fetch",
  };
}

function chunkText(text: string, size = 900, overlap = 150, maxChunks = 80): string[] {
  const cleaned = text.slice(0, 120000).trim();
  const chunks: string[] = [];
  let start = 0;
  while (start < cleaned.length && chunks.length < maxChunks) {
    const end = Math.min(cleaned.length, start + size);
    const slice = cleaned.slice(start, end).trim();
    if (slice.length > 0) chunks.push(slice);
    if (end >= cleaned.length) break;
    start = end - overlap;
  }
  return chunks;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: cors });
  }

  try {
    const body = await req.json();
    const kind = body.kind as "url" | "pdf" | "text";
    const courseId = typeof body.course_id === "string" && body.course_id ? body.course_id : null;
    const category =
      body.category === "exam_sample" || body.category === "syllabus" ? body.category : "material";

    let rawText = typeof body.text === "string" ? body.text.trim() : "";
    let title = typeof body.title === "string" ? body.title.trim() : "";
    const url = typeof body.url === "string" ? body.url.trim() : null;
    let via = kind;

    if (kind === "url") {
      if (!url) return json({ error: "Falta el campo url" }, 400);
      const scraped = await scrapeUrl(url);
      rawText = scraped.text;
      if (!title) title = scraped.title || url;
      via = scraped.via;
    }

    if (!title) {
      title =
        category === "exam_sample"
          ? "Examen muestra del profesor"
          : url || "Material de estudio";
    }
    if (rawText.length < 50) {
      return json({ error: "El contenido es demasiado corto (mínimo 50 caracteres)." }, 400);
    }

    const pieces = chunkText(rawText, 900, 150, 80);
    const supabase = userClient(req);

    const { data: source, error: srcErr } = await supabase
      .from("sources")
      .insert({
        course_id: courseId,
        title,
        kind,
        category,
        url,
        chunk_count: 0,
      })
      .select()
      .single();

    if (srcErr || !source) {
      return json({ error: srcErr?.message || "No se pudo guardar el contenido." }, 400);
    }

    const rows: { source_id: string; content: string; embedding: number[] }[] = [];
    for (const content of pieces) {
      const embedding = await embed(content);
      rows.push({ source_id: source.id, content, embedding });
    }

    const { error: chunkErr } = await supabase.from("chunks").insert(rows);
    if (chunkErr) {
      return json({ error: chunkErr.message }, 500);
    }

    await supabase
      .from("sources")
      .update({ chunk_count: rows.length })
      .eq("id", source.id);

    return json({
      source_id: source.id,
      title,
      category,
      chunks: rows.length,
      via,
    });
  } catch (e) {
    return json({ error: String(e) }, 500);
  }
});
