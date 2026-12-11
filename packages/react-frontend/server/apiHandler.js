import { AnalysisError } from "./groq.js";

export function apiError(error, fallback) {
  if (error instanceof AnalysisError) {
    return { status: error.status, message: error.message };
  }
  return { status: 500, message: fallback };
}

export function createIdeaApiHandler(handle, fallback) {
  return async function handler(req, res) {
    if (req.method !== "POST") {
      res.setHeader("Allow", "POST");
      res.status(405).json({ error: "Use POST." });
      return;
    }

    try {
      let body = req.body ?? {};
      if (typeof body === "string") {
        try {
          body = JSON.parse(body || "{}");
        } catch {
          throw new AnalysisError("Request body must be JSON.", 400);
        }
      }
      const result = await handle({
        body,
        apiKey: process.env.GROQ_API_KEY,
        authorization: req.headers.authorization,
        supabaseUrl:
          process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.VITE_SUPABASE_URL,
        supabaseAnonKey:
          process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
          process.env.VITE_SUPABASE_ANON_KEY,
      });
      res.status(200).json(result);
    } catch (error) {
      const { status, message } = apiError(error, fallback);
      res.status(status).json({ error: message });
    }
  };
}
