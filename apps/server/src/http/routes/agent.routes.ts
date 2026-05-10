import type { FastifyInstance } from "fastify";
import type { AgentMessage, PatchDecisionInput, StartAgentSessionInput } from "@plume/shared";
import type { Services } from "./types";

export async function agentRoutes(app: FastifyInstance, services: Services): Promise<void> {
  app.get<{ Querystring: { projectId?: string } }>("/api/agent/runtimes/detect", async (request) => {
    return { ok: true, data: await services.runtimes.detect(request.query.projectId) };
  });

  app.post<{ Body: StartAgentSessionInput }>("/api/agent/sessions", async (request) => {
    return { ok: true, data: await services.agents.start(request.body) };
  });

  app.post<{ Params: { sessionId: string }; Body: AgentMessage }>("/api/agent/sessions/:sessionId/messages", async (request) => {
    return { ok: true, data: await services.agents.sendMessage(request.params.sessionId, request.body) };
  });

  app.get<{ Params: { sessionId: string } }>("/api/agent/sessions/:sessionId/diff", async (request) => {
    return { ok: true, data: await services.agents.diff(request.params.sessionId) };
  });

  app.post<{ Params: { sessionId: string } }>("/api/agent/sessions/:sessionId/stop", async (request) => {
    await services.agents.stop(request.params.sessionId);
    return { ok: true, data: { stopped: true } };
  });

  app.delete<{ Params: { sessionId: string } }>("/api/agent/sessions/:sessionId", async (request) => {
    await services.agents.dispose(request.params.sessionId);
    return { ok: true, data: { deleted: true } };
  });

  app.post<{ Params: { sessionId: string }; Body: PatchDecisionInput }>("/api/agent/sessions/:sessionId/patch/accept", async (request) => {
    return { ok: true, data: await services.patches.accept(request.params.sessionId, request.body) };
  });

  app.post<{ Params: { sessionId: string }; Body: PatchDecisionInput }>("/api/agent/sessions/:sessionId/patch/reject", async (request) => {
    return { ok: true, data: await services.patches.reject(request.params.sessionId, request.body) };
  });
}
