import app from "../server";

interface Env {
  DB?: D1Database;
  ASSETS?: Fetcher;
  OMDB_API_KEY?: string;
  GEMINI_API_KEY?: string;
  APP_URL?: string;
  ANDROID_APK_URL?: string;
  NODE_ENV?: string;
  DISABLE_HMR?: string;
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    if (typeof env.OMDB_API_KEY === "string") {
      (globalThis as Record<string, unknown>).__OPENMOVIES_OMDB_KEY__ = env.OMDB_API_KEY;
    }

    if (typeof process !== "undefined" && process.env) {
      for (const [key, value] of Object.entries(env)) {
        if (typeof value === "string") {
          process.env[key] = value;
        }
      }
    }

    if (env.ASSETS && !new URL(request.url).pathname.startsWith("/api/")) {
      return env.ASSETS.fetch(request);
    }

    return app.fetch(request, env, ctx);
  },
};
