import React, { useState, useRef, useEffect } from "react";
import { useAppData } from "@/hooks/useAppData";
import { computeDashboardKPIs, formatCurrency } from "@/lib/finance";
import { askAiGateway, AI_MODELS, getAiGatewayKey, setAiGatewayKey } from "@/lib/aiGateway";
import { Sparkles, X, Send, KeyRound, Loader2 } from "lucide-react";

export default function AiAssistantWidget() {
  const { projects, payments, expenses, invoices, quotations, domains, hosting } = useAppData();
  const [open, setOpen] = useState(false);
  const [showKeyInput, setShowKeyInput] = useState(false);
  const [keyInput, setKeyInput] = useState(() => getAiGatewayKey());
  const [model, setModel] = useState(AI_MODELS[0].id);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      content:
        "Hi! Main MyWork AI hoon (powered by Vercel AI Gateway). Aap mujhse pending payments, project summary, ya client reminder/quotation draft pooch sakte ho.",
    },
  ]);
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, open]);

  const buildSystemPrompt = () => {
    const k = computeDashboardKPIs(
      projects || [],
      payments || [],
      expenses || [],
      invoices || [],
      quotations || [],
      domains || [],
      hosting || []
    );
    return `You are MyWork AI Assistant inside a project & finance management app. Be concise, helpful, and reply in the user's language (English or Hinglish).
Live workspace summary:
- Total Projects: ${k.projectKPIs.total} (Completed: ${k.projectKPIs.completed}, Pending: ${k.projectKPIs.pending}, On Hold: ${k.projectKPIs.on_hold}, Declined: ${k.projectKPIs.declined})
- Total Project Value: ${formatCurrency(k.totalProjectValue)}
- Total Received: ${formatCurrency(k.totalReceived)}
- Total Pending: ${formatCurrency(k.totalPending)}
- Total Expenses: ${formatCurrency(k.totalExpenses)}
- Total Profit: ${formatCurrency(k.totalProfit)}`;
  };

  const handleSend = async (e) => {
    e?.preventDefault();
    const text = input.trim();
    if (!text || loading) return;

    const nextMessages = [...messages, { role: "user", content: text }];
    setMessages(nextMessages);
    setInput("");
    setLoading(true);

    try {
      const reply = await askAiGateway({
        messages: nextMessages.slice(-10),
        model,
        systemPrompt: buildSystemPrompt(),
      });
      setMessages((prev) => [...prev, { role: "assistant", content: reply }]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: `Error: ${err.message}` },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-lg transition"
          title="MyWork AI Assistant (Vercel AI Gateway)"
        >
          <Sparkles className="w-4 h-4" />
          AI Assistant
        </button>
      )}

      {open && (
        <div className="fixed bottom-5 right-5 z-50 w-[350px] sm:w-[390px] h-[500px] bg-white border border-slate-200 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
          <div className="px-4 py-3 bg-indigo-600 text-white flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4" />
              <span className="text-sm font-semibold">MyWork AI</span>
            </div>
            <div className="flex items-center gap-1.5">
              <select
                value={model}
                onChange={(e) => setModel(e.target.value)}
                className="text-[11px] bg-indigo-700 text-white rounded px-1.5 py-1 border border-indigo-500 focus:outline-none"
              >
                {AI_MODELS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setShowKeyInput((v) => !v)}
                className="p-1 rounded hover:bg-indigo-700"
                title="API Key Settings"
              >
                <KeyRound className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-1 rounded hover:bg-indigo-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {showKeyInput && (
            <div className="p-2.5 bg-slate-50 border-b border-slate-200 flex items-center gap-2">
              <input
                type="password"
                value={keyInput}
                onChange={(e) => setKeyInput(e.target.value)}
                placeholder="vck_... (Vercel AI Gateway Key)"
                className="flex-1 text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <button
                type="button"
                onClick={() => {
                  setAiGatewayKey(keyInput);
                  setShowKeyInput(false);
                }}
                className="px-2.5 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-medium"
              >
                Save
              </button>
            </div>
          )}

          <div className="flex-1 overflow-y-auto p-3 space-y-2.5 bg-slate-50/50">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[85%] rounded-xl px-3 py-2 text-xs whitespace-pre-wrap ${
                    m.role === "user"
                      ? "bg-indigo-600 text-white"
                      : "bg-white border border-slate-200 text-slate-700"
                  }`}
                >
                  {m.content}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex items-center gap-1.5 text-xs text-slate-400">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Thinking...
              </div>
            )}
            <div ref={endRef} />
          </div>

          <form onSubmit={handleSend} className="p-2.5 border-t border-slate-200 bg-white flex items-center gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask anything about your projects..."
              className="flex-1 text-xs px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="p-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
