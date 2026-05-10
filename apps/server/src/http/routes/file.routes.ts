import fs from "node:fs";
import path from "node:path";
import type { FastifyInstance } from "fastify";
import type { CreateFileInput, RenameFileInput, SaveFileInput } from "@plume/shared";
import type { Services } from "./types";

export async function fileRoutes(app: FastifyInstance, services: Services): Promise<void> {
  app.get<{ Params: { projectId: string }; Querystring: { q: string } }>("/api/projects/:projectId/search", async (request) => {
    return { ok: true, data: await services.files.search(request.params.projectId, request.query.q) };
  });

  app.get<{ Params: { projectId: string }; Querystring: { path: string } }>("/api/projects/:projectId/file", async (request) => {
    return { ok: true, data: await services.files.read(request.params.projectId, request.query.path) };
  });

  app.get<{ Params: { projectId: string }; Querystring: { path: string } }>("/api/projects/:projectId/asset", async (request, reply) => {
    const asset = await services.files.readAsset(request.params.projectId, request.query.path);
    reply.type(asset.mimeType);
    reply.header("Content-Length", String(asset.size));
    reply.header("Cache-Control", "no-cache");
    return fs.createReadStream(asset.absolutePath);
  });

  app.put<{ Params: { projectId: string }; Body: SaveFileInput }>("/api/projects/:projectId/file", async (request) => {
    const file = await services.files.save(request.params.projectId, request.body);
    services.ws.broadcast({ type: "file:changed", projectId: request.params.projectId, path: request.body.path, source: "user" });
    return { ok: true, data: file };
  });

  app.post<{ Params: { projectId: string }; Body: CreateFileInput }>("/api/projects/:projectId/file", async (request) => {
    await services.files.create(request.params.projectId, request.body);
    services.ws.broadcast({ type: "file:created", projectId: request.params.projectId, path: request.body.path });
    return { ok: true, data: await services.projects.getTree(request.params.projectId) };
  });

  app.post<{ Params: { projectId: string } }>("/api/projects/:projectId/asset/upload", async (request) => {
    let targetDir = "";
    const uploads = [];

    for await (const part of request.parts()) {
      if (part.type === "file") {
        const filename = safeUploadFilename(part.filename);
        const buffer = await part.toBuffer();
        const targetPath = targetDir ? `${targetDir}/${filename}` : filename;
        const uploaded = await services.files.uploadAsset(request.params.projectId, targetPath, buffer);
        uploads.push(uploaded);
        if (uploaded.overwritten) {
          services.ws.broadcast({ type: "file:changed", projectId: request.params.projectId, path: uploaded.path, source: "user" });
        } else {
          services.ws.broadcast({ type: "file:created", projectId: request.params.projectId, path: uploaded.path });
        }
      } else if (part.fieldname === "targetDir") {
        targetDir = String(part.value ?? "").replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
      }
    }

    if (!uploads.length) {
      throw new Error("Missing asset file");
    }
    return { ok: true, data: uploads };
  });

  app.patch<{ Params: { projectId: string }; Body: RenameFileInput }>("/api/projects/:projectId/file/rename", async (request) => {
    await services.files.rename(request.params.projectId, request.body);
    services.ws.broadcast({ type: "file:renamed", projectId: request.params.projectId, oldPath: request.body.oldPath, newPath: request.body.newPath });
    return { ok: true, data: await services.projects.getTree(request.params.projectId) };
  });

  app.delete<{ Params: { projectId: string }; Querystring: { path: string } }>("/api/projects/:projectId/file", async (request) => {
    await services.files.delete(request.params.projectId, request.query.path);
    services.ws.broadcast({ type: "file:deleted", projectId: request.params.projectId, path: request.query.path });
    return { ok: true, data: await services.projects.getTree(request.params.projectId) };
  });
}

function safeUploadFilename(filename: string): string {
  const base = path.basename(filename.replace(/\\/g, "/")).trim();
  if (!base || base === "." || base === "..") {
    throw new Error("Uploaded file name is invalid");
  }
  return base;
}
