import type { FastifyInstance } from "fastify";

export async function settingsRoutes(app: FastifyInstance): Promise<void> {
  app.get("/api/settings", async () => ({
    ok: true,
    data: {
      compiler: { profile: "latexmk-pdf", autoCompileDebounceMs: 1000 },
      allowSensitiveFilesForAgent: false
    }
  }));
}
