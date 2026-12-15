import { httpServerHandler } from "cloudflare:node";
import app from "../server";

export default {
  async fetch(request: Request, env: Record<string, unknown>, ctx: ExecutionContext) {
    Object.assign(process.env, env);
    return httpServerHandler(app)(request, env, ctx);
  },
};
