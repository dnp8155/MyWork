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
  { id: "meta/llama-3.1-8b-instruct", label: "Llama 3.1 8B (NVIDIA)" },
  { id: "meta/llama-3.3-70b-instruct", label: "Llama 3.3 70B (NVIDIA)" },
];

/**
 * Sends a chat completion request via /api/ai (server-side proxy, no CORS).
 */
export async function askAiGateway({ messages, model = "meta/llama-3.1-8b-instruct", systemPrompt = "" }) {
  const apiKey = getAiGatewayKey();

  const fullMessages = systemPrompt
    ? [{ role: "system", content: systemPrompt }, ...messages]
    : messages;

  const res = await fetch("/api/ai", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      messages: fullMessages,
      apiKey,
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `AI error (${res.status})`);
  }

  return data.choices?.[0]?.message?.content || "No response received.";
}
