/** The AI models the copilot can use. Every one has a free plan and speaks the same protocol. A model is on when its key is set on the server. */
export interface Model { id: string; label: string; by: string; /** Name of the environment variable that holds the key. */ key: string; url: string; model: string; /** Extra settings this model needs. */ extra?: Record<string, unknown>; /** What people should know before choosing it. */ note: string }
const GROQ = { key: "GROQ_API_KEY", url: "https://api.groq.com/openai/v1", by: "Groq" };
/** In order of preference: the Groq ones by how they did in scripts/ai-bench.ts, the rest until someone with a key has run it. An admin can put another one first. */
export const MODELS: Model[] = [
  { id: "gpt-oss-120b", label: "GPT-OSS 120B", ...GROQ, model: "openai/gpt-oss-120b", extra: { reasoning_effort: "medium", include_reasoning: false }, note: "Careful with numbers" },
  { id: "qwen-27b", label: "Qwen 3.8 27B", ...GROQ, model: "qwen/qwen3.8-27b", extra: { reasoning_effort: "default", reasoning_format: "hidden" }, note: "Quick" },
  { id: "nemotron", label: "Nemotron 3.5 Super", by: "NVIDIA", key: "NVIDIA_API_KEY", url: "https://integrate.api.nvidia.com/v1", model: "nvidia/nemotron-3.5-super-vl-120b-a12b", note: "Good at long tasks" },
  { id: "gemini", label: "Gemini 3.8 Flash", by: "Google", key: "GEMINI_API_KEY", url: "https://generativelanguage.googleapis.com/v1beta/openai", model: "gemini-3.8-flash", note: "Few free questions a day" },
  { id: "mistral", label: "Mistral Medium", by: "Mistral", key: "MISTRAL_API_KEY", url: "https://api.mistral.ai/v1", model: "mistral-medium-latest", note: "Made in Europe" },
  { id: "nemotron-ultra", label: "Nemotron 3 Ultra", by: "OpenRouter", key: "OPENROUTER_API_KEY", url: "https://openrouter.ai/api/v1", model: "nvidia/nemotron-3-ultra-550b-a55b:free", note: "Largest, and slower" },
  { id: "gpt-oss-20b", label: "GPT-OSS 20B", ...GROQ, model: "openai/gpt-oss-20b", extra: { reasoning_effort: "medium", include_reasoning: false }, note: "Small and quick" },
];
