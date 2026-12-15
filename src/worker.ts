import app from "../server";

interface Env {
  DB?: D1Database;
  ASSETS?: Fetcher;
  OMDB_API_KEY?: string;
  GEMINI_API_KEY?: string;
  APP_URL?: string;
  NODE_ENV?: string;
  DISABLE_HMR?: string;
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    // Expose Cloudflare secrets and variables to process.env so api/_imdb.ts and api/_anime.ts can read OMDB_API_KEY
    if (typeof process !== "undefined" && process.env) {
      for (const [key, value] of Object.entries(env)) {
        if (typeof value === "string") {
          process.env[key] = value;
        }
      }
    }

    return app.fetch(request, env, ctx);
  },
};
