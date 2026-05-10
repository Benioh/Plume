import type { FastifyInstance } from "fastify";
import type { CreateProjectInput, OpenPathInput, UpdateProjectSettingsInput } from "@plume/shared";
import type { Services } from "./types";

export async function projectRoutes(app: FastifyInstance, services: Services): Promise<void> {
  app.get("/api/projects", async () => {
    return { ok: true, data: services.projects.list() };
  });

  app.post<{ Params: { projectId: string } }>("/api/projects/:projectId/forget", async (request) => {
    await services.watchers.close(request.params.projectId).catch(() => undefined);
    await services.projects.forget(request.params.projectId);
    return { ok: true, data: { forgotten: true } };
  });

  app.post<{ Body: CreateProjectInput }>("/api/projects/create", async (request) => {
    const project = await services.projects.createProject(request.body);
    services.watchers.watch(project.id, services.projects.get(project.id).rootPath, services.ws);
    return { ok: true, data: project };
  });

  app.post<{ Body: OpenPathInput }>("/api/projects/open-path", async (request) => {
    const project = await services.projects.openPath(request.body.path, request.body.name);
    services.watchers.watch(project.id, services.projects.get(project.id).rootPath, services.ws);
    return { ok: true, data: project };
  });

  app.post("/api/projects/import-zip", async (request) => {
    let buffer: Buffer | undefined;
    let fileName = "plume-import.zip";
    let targetParentPath: string | undefined;
    let projectName: string | undefined;

    for await (const part of request.parts()) {
      if (part.type === "file") {
        if (!buffer) {
          buffer = await part.toBuffer();
          fileName = part.filename || fileName;
        } else {
          await part.toBuffer();
        }
      } else if (part.fieldname === "targetParentPath") {
        targetParentPath = String(part.value ?? "");
      } else if (part.fieldname === "name") {
        projectName = String(part.value ?? "");
      }
    }

    if (!buffer) {
      throw new Error("Missing zip file");
    }
    const project = await services.projects.importZip(buffer, targetParentPath, fileName, projectName);
    services.watchers.watch(project.id, services.projects.get(project.id).rootPath, services.ws);
    return { ok: true, data: project };
  });

  app.get<{ Params: { projectId: string } }>("/api/projects/:projectId", async (request) => {
    return { ok: true, data: await services.projects.markOpened(request.params.projectId) };
  });

  app.get<{ Params: { projectId: string } }>("/api/projects/:projectId/tree", async (request) => {
    return { ok: true, data: await services.projects.getTree(request.params.projectId) };
  });

  app.patch<{ Params: { projectId: string }; Body: UpdateProjectSettingsInput }>("/api/projects/:projectId/settings", async (request) => {
    return { ok: true, data: await services.projects.updateSettings(request.params.projectId, request.body) };
  });

  app.delete<{ Params: { projectId: string } }>("/api/projects/:projectId", async (request) => {
    await services.watchers.close(request.params.projectId);
    return { ok: true, data: { removed: true } };
  });

  app.get<{ Params: { projectId: string } }>("/api/projects/:projectId/outline", async (request) => {
    const project = services.projects.get(request.params.projectId);
    return { ok: true, data: await services.scanner.scan(project.rootPath) };
  });
}
