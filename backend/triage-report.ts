// Database Webhook target for INSERT on public.civic_reports.
// Deploy with JWT verification off. Authenticate the caller with TRIAGE_WEBHOOK_SECRET.
// Required secrets: OPENAI_API_KEY, TRIAGE_WEBHOOK_SECRET.
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are injected by Supabase.
// Optional: OPENAI_BASE_URL, CIVICLENS_CHAT_MODEL, CIVICLENS_EMBEDDING_MODEL.

import { createClient } from "npm:@supabase/supabase-js@2";

const CATEGORIES = [
  "Pothole",
  "Garbage",
  "Water Leakage",
  "Broken Streetlight",
  "Damaged Infrastructure",
  "Other",
] as const;

type Category = (typeof CATEGORIES)[number];

interface ReportRecord {
  id?: string;
  title?: string;
  description?: string;
  category?: string;
}

interface WebhookPayload {
  type?: string;
  table?: string;
  schema?: string;
  record?: ReportRecord | null;
}

interface Triage {
  category: Category;
  ai_priority_score: number;
  ai_summary: string;
}

const EMBEDDING_DIMENSIONS = 1536;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function timingSafeEqual(left: string, right: string): boolean {
  const a = new TextEncoder().encode(left);
  const b = new TextEncoder().encode(right);
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) mismatch |= a[i] ^ b[i];
  return mismatch === 0;
}

function requireEnv(name: string): string {
  const value = Deno.env.get(name)?.trim();
  if (!value) throw new Error(`Missing secret ${name}`);
  return value;
}

function clampPriority(value: unknown): number {
  const score = Number(value);
  if (!Number.isInteger(score) || score < 1 || score > 5) {
    throw new Error("Model returned an invalid ai_priority_score");
  }
  return score;
}

function asCategory(value: unknown): Category {
  if (typeof value === "string" && (CATEGORIES as readonly string[]).includes(value)) {
    return value as Category;
  }
  return "Other";
}

async function postJson(url: string, apiKey: string, body: unknown): Promise<unknown> {
  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(25_000),
  });
  if (!response.ok) {
    throw new Error(`Model API failed with HTTP ${response.status}`);
  }
  return response.json();
}

async function triageReport(baseUrl: string, apiKey: string, model: string, record: ReportRecord): Promise<Triage> {
  const payload = await postJson(`${baseUrl}/chat/completions`, apiKey, {
    model,
    temperature: 0,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content:
          "You triage civic infrastructure reports. Reply with JSON only: " +
          `{"category": one of ${CATEGORIES.join(" | ")}, "ai_priority_score": integer 1-5, "ai_summary": string}. ` +
          "1 is low inconvenience. 5 is an immediate safety hazard. The summary is one sentence and must not invent a street address or claim the photo proves a legal violation.",
      },
      {
        role: "user",
        content: `Title: ${record.title ?? ""}\nDescription: ${record.description ?? ""}`,
      },
    ],
  }) as { choices?: Array<{ message?: { content?: string } }> };

  const content = payload.choices?.[0]?.message?.content;
  if (!content) throw new Error("Model returned an empty triage");
  const parsed = JSON.parse(content) as Partial<Triage>;
  const summary = typeof parsed.ai_summary === "string" ? parsed.ai_summary.trim() : "";
  if (!summary) throw new Error("Model returned an empty ai_summary");
  return {
    category: asCategory(parsed.category),
    ai_priority_score: clampPriority(parsed.ai_priority_score),
    ai_summary: summary.slice(0, 600),
  };
}

async function embedText(baseUrl: string, apiKey: string, model: string, text: string): Promise<number[]> {
  const payload = await postJson(`${baseUrl}/embeddings`, apiKey, {
    model,
    input: text.slice(0, 12_000),
    dimensions: EMBEDDING_DIMENSIONS,
  }) as { data?: Array<{ embedding?: number[] }> };

  const embedding = payload.data?.[0]?.embedding;
  if (!embedding || embedding.length !== EMBEDDING_DIMENSIONS) {
    throw new Error(`Embedding must have ${EMBEDDING_DIMENSIONS} dimensions`);
  }
  return embedding;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "POST required" }, 405);

  try {
    const webhookSecret = requireEnv("TRIAGE_WEBHOOK_SECRET");
    const provided = req.headers.get("x-webhook-secret") ?? "";
    if (!timingSafeEqual(provided, webhookSecret)) return json({ error: "Unauthorized" }, 401);

    const body = (await req.json()) as WebhookPayload;
    if (body.type !== "INSERT" || body.table !== "civic_reports" || body.schema !== "public") {
      return json({ skipped: true });
    }

    const record = body.record;
    if (!record?.id) return json({ error: "Webhook record is missing id" }, 400);

    const supabase = createClient(
      requireEnv("SUPABASE_URL"),
      requireEnv("SUPABASE_SERVICE_ROLE_KEY"),
      { auth: { persistSession: false, autoRefreshToken: false } },
    );

    const { data: current, error: readError } = await supabase
      .from("civic_reports")
      .select("id, embedding, ai_summary")
      .eq("id", record.id)
      .maybeSingle();
    if (readError) throw new Error(readError.message);
    if (!current) return json({ skipped: true, reason: "report not found" });
    if (current.embedding && current.ai_summary) return json({ skipped: true, reason: "already triaged" });

    const baseUrl = (Deno.env.get("OPENAI_BASE_URL") ?? "https://api.openai.com/v1").replace(/\/$/, "");
    const apiKey = requireEnv("OPENAI_API_KEY");
    const chatModel = Deno.env.get("CIVICLENS_CHAT_MODEL") ?? "gpt-4o-mini";
    const embeddingModel = Deno.env.get("CIVICLENS_EMBEDDING_MODEL") ?? "text-embedding-3-small";

    const triage = await triageReport(baseUrl, apiKey, chatModel, record);
    const embedding = await embedText(
      baseUrl,
      apiKey,
      embeddingModel,
      `${record.title ?? ""}\n${record.description ?? ""}\n${triage.ai_summary}`,
    );

    const { error: updateError } = await supabase
      .from("civic_reports")
      .update({
        category: triage.category,
        ai_priority_score: triage.ai_priority_score,
        ai_summary: triage.ai_summary,
        embedding,
      })
      .eq("id", record.id);
    if (updateError) throw new Error(updateError.message);

    return json({ id: record.id, category: triage.category, ai_priority_score: triage.ai_priority_score });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Triage failed";
    return json({ error: message }, 500);
  }
});
