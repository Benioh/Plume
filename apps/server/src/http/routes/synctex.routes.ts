import type { FastifyInstance } from "fastify";
import type { ForwardSynctexInput, InverseSynctexInput } from "@plume/shared";
import type { Services } from "./types";

export async function synctexRoutes(app: FastifyInstance, services: Services): Promise<void> {
  app.post<{ Params: { projectId: string }; Body: ForwardSynctexInput }>("/api/projects/:projectId/synctex/forward", async (request) => {
    return { ok: true, data: await services.synctex.forward(request.params.projectId, request.body) };
  });

  app.post<{ Params: { projectId: string }; Body: InverseSynctexInput }>("/api/projects/:projectId/synctex/inverse", async (request) => {
    return { ok: true, data: await services.synctex.inverse(request.params.projectId, request.body) };
  });
}
