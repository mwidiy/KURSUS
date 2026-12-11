export interface DeepSeekMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

function stripMarkdownFences(raw: string): string {
  return raw
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();
}

function extractFirstJsonObject(raw: string): string | null {
  const cleaned = stripMarkdownFences(raw);
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) return null;
  return cleaned.slice(start, end + 1);
}

export async function callDeepSeekRaw(
  messages: DeepSeekMessage[],
  options?: { temperature?: number; maxTokens?: number }
): Promise<string> {
  const url = process.env.DEEPSEEK_API_URL || "https://zyrouter.com/v1/chat/completions";
  const apiKey = process.env.DEEPSEEK_API_KEY;
  const model = process.env.DEEPSEEK_MODEL || "claude-haiku-5-5";

  if (!apiKey) {
    throw new Error("Missing DEEPSEEK_API_KEY");
  }

  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      stream: false,
      temperature: options?.temperature ?? 0.35,
      max_tokens: options?.maxTokens ?? 700,
      messages,
    }),
    signal: AbortSignal.timeout(45000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`DeepSeek API error ${res.status}: ${errText.slice(0, 200)}`);
  }

  const data = await res.json();
  const content: string | undefined = data?.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error("DeepSeek API returned empty message content");
  }
  return content;
}

export async function callDeepSeekJSON<T>(
  systemPrompt: string,
  userPrompt: string,
  fallback: T,
  options?: { temperature?: number; maxTokens?: number }
): Promise<{ data: T; usedFallback: boolean }> {
  try {
    const raw = await callDeepSeekRaw(
      [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      options
    );
    const jsonSlice = extractFirstJsonObject(raw);
    if (!jsonSlice) {
      return { data: fallback, usedFallback: true };
    }
    const parsed = JSON.parse(jsonSlice) as T;
    return { data: parsed, usedFallback: false };
  } catch (err) {
    console.error("[DeepSeek JSON fallback triggered]", err);
    return { data: fallback, usedFallback: true };
  }
}
