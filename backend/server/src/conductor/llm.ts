export type LlmTool = { name: string; description: string; parameters: Record<string, unknown> };

export type LlmTurn =
  | { role: 'user'; text: string }
  | { role: 'model'; text?: string; functionCalls?: Array<{ name: string; args: Record<string, unknown> }> }
  | { role: 'tool'; name: string; response: unknown };

export type LlmResult = {
  text: string;
  functionCalls: Array<{ name: string; args: Record<string, unknown> }>;
};

interface GeminiPart {
  text?: string;
  functionCall?: { name: string; args?: Record<string, unknown> };
}

interface GeminiResponse {
  candidates?: Array<{ content?: { parts?: GeminiPart[] } }>;
  error?: { message?: string };
}

export function toGeminiRequest(input: { system: string; turns: LlmTurn[]; tools: LlmTool[] }): unknown {
  const contents = input.turns.map((turn) => {
    if (turn.role === 'user') return { role: 'user', parts: [{ text: turn.text }] };
    if (turn.role === 'model') {
      const parts: Array<Record<string, unknown>> = [];
      if (turn.text) parts.push({ text: turn.text });
      for (const fc of turn.functionCalls ?? []) parts.push({ functionCall: { name: fc.name, args: fc.args } });
      return { role: 'model', parts };
    }
    return { role: 'user', parts: [{ functionResponse: { name: turn.name, response: { result: turn.response } } }] };
  });

  const body: Record<string, unknown> = {
    systemInstruction: { parts: [{ text: input.system }] },
    contents,
  };
  if (input.tools.length) body.tools = [{ functionDeclarations: input.tools }];
  return body;
}

export async function generateWithTools(input: {
  system: string;
  turns: LlmTurn[];
  tools: LlmTool[];
}): Promise<LlmResult> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error('GEMINI_API_KEY not configured');

  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15_000);
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(toGeminiRequest(input)),
        signal: ctrl.signal,
      },
    );
    const json = (await res.json().catch(() => ({}))) as GeminiResponse;
    if (!res.ok) throw new Error(json.error?.message || `Gemini error (${res.status})`);

    const parts = json.candidates?.[0]?.content?.parts ?? [];
    return {
      text: parts.map((p) => p.text ?? '').join(''),
      functionCalls: parts
        .filter((p): p is GeminiPart & { functionCall: { name: string; args?: Record<string, unknown> } } => Boolean(p.functionCall))
        .map((p) => ({ name: p.functionCall.name, args: p.functionCall.args ?? {} })),
    };
  } finally {
    clearTimeout(timer);
  }
}
