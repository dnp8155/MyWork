const AI_GATEWAY_URL = "https://ai-gateway.vercel.sh/v1/chat/completions";
const NVIDIA_URL = "https://integrate.api.nvidia.com/v1/chat/completions";
const KEY_STORAGE = "vercel_ai_gateway_key";

export function getAiGatewayKey() {
  return (
    import.meta.env.VITE_NVIDIA_API_KEY ||
    import.meta.env.VITE_AI_GATEWAY_API_KEY ||
    import.meta.env.AI_GATEWAY_API_KEY ||
    localStorage.getItem(KEY_STORAGE) ||
    ""
  ).trim();
}

export function setAiGatewayKey(key) {
  if (key?.trim()) {
    localStorage.setItem(KEY_STORAGE, key.trim());
  }
}

export const AI_MODELS = [
  { id: "openai/gpt-4o-mini", label: "GPT-4o Mini" },
  { id: "google/gemini-2.0-flash", label: "Gemini 2.0 Flash" },
  { id: "anthropic/claude-3.5-haiku", label: "Claude 3.5 Haiku" },
];

/**
 * Sends a chat completion request through Vercel AI Gateway.
 */
export async function askAiGateway({ messages, model = "openai/gpt-4o-mini", systemPrompt = "" }) {
  const apiKey = getAiGatewayKey();
  if (!apiKey) {
    throw new Error(
      "Vercel AI Gateway API key is missing. Add VITE_AI_GATEWAY_API_KEY in Vercel or paste it in the AI settings."
    );
  }

  const fullMessages = systemPrompt
    ? [{ role: "system", content: systemPrompt }, ...messages]
    : messages;

  const isNvidia = apiKey.startsWith("nvapi-");
  const endpoint = isNvidia ? NVIDIA_URL : AI_GATEWAY_URL;
  const resolvedModel = isNvidia ? "meta/llama-3.1-8b-instruct" : model;

  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: resolvedModel,
      messages: fullMessages,
      temperature: 0.5,
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`AI Gateway error (${res.status}): ${errText || res.statusText}`);
  }

  const data = await res.json();
  return data.choices?.[0]?.message?.content || "No response received.";
}
