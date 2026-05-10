import fs from "node:fs";
import type { FastifyInstance } from "fastify";
import type { CompileRequest } from "@plume/shared";
import type { Services } from "./types";

export async function compileRoutes(app: FastifyInstance, services: Services): Promise<void> {
  app.post<{ Params: { projectId: string }; Body: CompileRequest }>("/api/projects/:projectId/compile", async (request) => {
    return { ok: true, data: await services.compiles.compile(request.params.projectId, request.body) };
  });

  app.post<{ Params: { projectId: string } }>("/api/projects/:projectId/compile/cancel", async (request) => {
    return { ok: true, data: services.compiles.cancel(request.params.projectId) };
  });

  app.get<{ Params: { projectId: string } }>("/api/projects/:projectId/compile/latest", async (request) => {
    return { ok: true, data: services.compiles.latest(request.params.projectId) };
  });

  app.get<{ Params: { projectId: string } }>("/api/projects/:projectId/compile/log", async (request) => {
    return { ok: true, data: services.compiles.latest(request.params.projectId)?.log ?? "" };
  });

  app.get<{ Params: { projectId: string } }>("/api/projects/:projectId/compile/diagnostics", async (request) => {
    return { ok: true, data: services.compiles.latest(request.params.projectId)?.diagnostics ?? [] };
  });

  app.get<{ Params: { projectId: string } }>("/api/projects/:projectId/pdf/artifact-info", async (request) => {
    return { ok: true, data: await services.pdfs.getLatest(request.params.projectId) };
  });

  app.get<{ Params: { projectId: string } }>("/api/projects/:projectId/pdf/latest", async (request, reply) => {
    const pdf = await services.pdfs.getLatest(request.params.projectId);
    if (!pdf.exists || !pdf.path) {
      reply.status(404);
      return { ok: false, error: "No PDF artifact is available" };
    }
    reply.type("application/pdf");
    return fs.createReadStream(pdf.path);
  });
}
