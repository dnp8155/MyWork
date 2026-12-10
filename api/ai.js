export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const { messages, model, apiKey: clientKey } = req.body || {};
    const apiKey = (
      process.env.VITE_NVIDIA_API_KEY ||
      process.env.AI_GATEWAY_API_KEY ||
      process.env.VITE_AI_GATEWAY_API_KEY ||
      clientKey ||
      ""
    ).trim();

    if (!apiKey) {
      return res.status(400).json({ error: "API key is missing." });
    }

    const isNvidia = apiKey.startsWith("nvapi-");
    const endpoint = isNvidia
      ? "https://integrate.api.nvidia.com/v1/chat/completions"
      : "https://ai-gateway.vercel.sh/v1/chat/completions";

    const resolvedModel = model || (isNvidia ? "meta/llama-3.1-8b-instruct" : "openai/gpt-4o-mini");

    const upstream = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: resolvedModel,
        messages,
        temperature: 0.5,
      }),
    });

    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      return res.status(upstream.status).json({
        error: data?.error?.message || data?.detail || upstream.statusText,
      });
    }

    return res.status(200).json(data);
  } catch (err) {
    return res.status(500).json({ error: err.message || "Internal server error" });
  }
}
