/** The AI models the copilot can use. Every one has a free plan and speaks the same protocol. A model is on when its key is set on the server. */
export interface Model { id: string; label: string; by: string; /** Name of the environment variable that holds the key. */ key: string; url: string; model: string; /** Extra settings this model needs. */ extra?: Record<string, unknown>; /** Got at least 23 of the 24 checks in scripts/ai-bench.ts right. */ good?: boolean; /** What people should know before choosing it. */ note: string }
const GROQ = { key: "GROQ_API_KEY", url: "https://api.groq.com/openai/v1", by: "Groq" };
/** In order of preference: by how they did in scripts/ai-bench.ts, then how much their free plans allow. An admin can put another one first. */
export const MODELS: Model[] = [
  { id: "gpt-oss-120b", label: "GPT-OSS 120B", ...GROQ, model: "openai/gpt-oss-120b", extra: { reasoning_effort: "medium", include_reasoning: false }, good: true, note: "Careful with numbers" },
  { id: "nemotron", label: "Nemotron 3.5 Super", by: "NVIDIA", key: "NVIDIA_API_KEY", url: "https://integrate.api.nvidia.com/v1", model: "nvidia/nemotron-3.5-super-vl-120b-a12b", good: true, note: "Good at long tasks" },
  { id: "qwen-27b", label: "Qwen 3.8 27B", ...GROQ, model: "qwen/qwen3.8-27b", extra: { reasoning_effort: "default", reasoning_format: "hidden" }, good: true, note: "Quick" },
  { id: "gemini", label: "Gemini 3.8 Flash", by: "Google", key: "GEMINI_API_KEY", url: "https://generativelanguage.googleapis.com/v1beta/openai", model: "gemini-3.8-flash", note: "Few free questions a day" },
  { id: "nemotron-ultra", label: "Nemotron 3 Ultra", by: "OpenRouter", key: "OPENROUTER_API_KEY", url: "https://openrouter.ai/api/v1", model: "nvidia/nemotron-3-ultra-550b-a55b:free", note: "Largest, and slower" },
  { id: "gpt-oss-20b", label: "GPT-OSS 20B", ...GROQ, model: "openai/gpt-oss-20b", extra: { reasoning_effort: "medium", include_reasoning: false }, note: "Small and quick" },
  { id: "mistral", label: "Ministral 14B", by: "Mistral", key: "MISTRAL_API_KEY", url: "https://api.mistral.ai/v1", model: "ministral-14b-latest", note: "Two calls a minute on the free plan" },
];
