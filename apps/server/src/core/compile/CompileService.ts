import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { execa, type ResultPromise } from "execa";
import type { CompileJob, CompileProfile, CompileRequest } from "@plume/shared";
import type { WsHub } from "../../http/ws/wsServer";
import { logger } from "../../logger";
import { ProjectManager } from "../project/ProjectManager";
import { assertRelativeProjectPath } from "../security";
import { PdfArtifactService } from "../pdf/PdfArtifactService";
import { buildCompileProfile, inferCompileProfile } from "./CompileProfiles";
import { CompileQueue } from "./CompileQueue";
import { LatexLogParser } from "./LatexLogParser";

export class CompileService {
  private latestJobs = new Map<string, CompileJob>();
  private activeProcesses = new Map<string, { kill(signal?: NodeJS.Signals): void }>();
  private parser = new LatexLogParser();
  private queue = new CompileQueue();

  constructor(
    private projects: ProjectManager,
    private pdfs: PdfArtifactService,
    private ws: WsHub
  ) {}

  latest(projectId: string): CompileJob | null {
    return this.latestJobs.get(projectId) ?? null;
  }

  cancel(projectId: string): CompileJob | null {
    const job = this.latestJobs.get(projectId);
    const processHandle = job ? this.activeProcesses.get(job.jobId) : undefined;
    if (!job || !processHandle) {
      return job ?? null;
    }
    processHandle.kill("SIGTERM");
    job.status = "canceled";
    job.finishedAt = new Date().toISOString();
    this.latestJobs.set(projectId, job);
    this.emitJob(job);
    return job;
  }

  async compile(projectId: string, input: CompileRequest): Promise<CompileJob> {
    const project = this.projects.get(projectId);
    const rootFile = assertRelativeProjectPath(input.rootFile ?? project.rootFile);
    const job: CompileJob = {
      projectId,
      jobId: `c_${randomUUID()}`,
      status: "queued",
      reason: input.reason,
      rootFile,
      profile: input.profile ?? project.compileProfile,
      diagnostics: []
    };
    this.latestJobs.set(projectId, job);
    this.emitJob(job);
    return this.queue.enqueue(projectId, () => this.run(job));
  }

  private async run(job: CompileJob): Promise<CompileJob> {
    const project = this.projects.get(job.projectId);
    const rootAbs = path.join(project.rootPath, job.rootFile);
    await fs.mkdir(path.join(project.rootPath, ".plume", "build"), { recursive: true });
    const rootContent = await fs.readFile(rootAbs, "utf8");
    const profile = await this.withFallbackProfile(buildCompileProfile(inferCompileProfile(rootContent, job.profile), job.rootFile), job.rootFile);
    job.profile = profile.id;
    job.status = "compiling";
    job.startedAt = new Date().toISOString();
    this.ws.broadcast({ type: "compile:start", projectId: job.projectId, jobId: job.jobId });
    this.emitJob(job);

    try {
      const completeProfile = this.withCompleteBuildArgs(profile, job.reason);
      const outputs: string[] = [];
      const maxPasses = this.compilePassCount(completeProfile, job.reason);
      let result = await this.runCompilePass(job, project.rootPath, completeProfile, 1, maxPasses);
      outputs.push(result.all ?? "");
      if (completeProfile.command === "latexmk" && job.reason !== "autosave") {
        let followupProfile = completeProfile;
        for (let pass = 2; pass <= maxPasses; pass += 1) {
          if (result.exitCode === 0 && !(await this.needsAnotherLatexPass(project.rootPath, job.rootFile))) {
            break;
          }
          const latexmkBibFailure = this.isLatexmkBibliographyFailure(result.all ?? "");
          if (followupProfile.command === "latexmk" && (latexmkBibFailure || (await this.needsBibliographyTool(project.rootPath, job.rootFile)))) {
            await this.runBibliographyToolIfNeeded(job, project.rootPath, job.rootFile, outputs, latexmkBibFailure);
            followupProfile = await this.directEngineProfileForLatexmk(project.rootPath, rootContent, completeProfile, job.rootFile);
          }
          result = await this.runCompilePass(job, project.rootPath, followupProfile, pass, maxPasses);
          outputs.push(result.all ?? "");
        }
      } else if (result.exitCode === 0 && completeProfile.command !== "latexmk") {
        await this.runBibliographyToolIfNeeded(job, project.rootPath, job.rootFile, outputs);
        for (let pass = 2; pass <= maxPasses; pass += 1) {
          if (!(await this.needsAnotherLatexPass(project.rootPath, job.rootFile))) {
            break;
          }
          result = await this.runCompilePass(job, project.rootPath, completeProfile, pass, maxPasses);
          outputs.push(result.all ?? "");
          if (result.exitCode !== 0) {
            break;
          }
        }
      }
      this.activeProcesses.delete(job.jobId);
      if (this.latestJobs.get(job.projectId)?.status === "canceled") {
        job.status = "canceled";
        return job;
      }
      const log = await this.readLog(project.rootPath, job.rootFile);
      job.log = [...outputs, log].filter(Boolean).join("\n");
      job.diagnostics = this.parser.parse(job.log);
      job.finishedAt = new Date().toISOString();
      const pdf = await this.pdfs.getLatest(job.projectId, job.rootFile);
      if (result.exitCode === 0 && pdf.exists) {
        job.status = "success";
        job.pdfUrl = `/api/projects/${job.projectId}/pdf/latest?v=${job.jobId}`;
        this.ws.broadcast({ type: "compile:success", projectId: job.projectId, jobId: job.jobId, pdfUrl: job.pdfUrl });
      } else {
        job.status = "failed";
        job.error = result.failed ? result.shortMessage : "Compilation finished without a PDF artifact";
        this.ws.broadcast({ type: "compile:failed", projectId: job.projectId, jobId: job.jobId, diagnostics: job.diagnostics });
      }
      this.ws.broadcast({ type: "compile:diagnostics", projectId: job.projectId, jobId: job.jobId, diagnostics: job.diagnostics });
    } catch (error) {
      this.activeProcesses.delete(job.jobId);
      if (this.latestJobs.get(job.projectId)?.status === "canceled") {
        job.status = "canceled";
        return job;
      }
      job.status = "failed";
      job.error = error instanceof Error ? error.message : String(error);
      job.finishedAt = new Date().toISOString();
      job.diagnostics = [{ severity: "error", message: this.compilerError(job.error), raw: job.error }];
      this.ws.broadcast({ type: "compile:failed", projectId: job.projectId, jobId: job.jobId, diagnostics: job.diagnostics });
      logger.warn("compile failed", { projectId: job.projectId, jobId: job.jobId, error: job.error });
    }
    this.latestJobs.set(job.projectId, job);
    this.emitJob(job);
    return job;
  }

  private async readLog(projectRoot: string, rootFile: string): Promise<string> {
    const logPath = path.join(projectRoot, ".plume", "build", `${path.basename(rootFile, path.extname(rootFile))}.log`);
    try {
      return await fs.readFile(logPath, "utf8");
    } catch {
      return "";
    }
  }

  private compilePassCount(profile: CompileProfile, reason: CompileRequest["reason"]): number {
    if (profile.command === "tectonic" || reason === "autosave") {
      return 1;
    }
    return 3;
  }

  private withCompleteBuildArgs(profile: CompileProfile, reason: CompileRequest["reason"]): CompileProfile {
    if (reason === "autosave" || profile.command !== "latexmk" || profile.args.includes("-g")) {
      return profile;
    }
    return { ...profile, args: ["-g", ...profile.args] };
  }

  private async runCompilePass(job: CompileJob, cwd: string, profile: CompileProfile, pass: number, passCount: number) {
    if (passCount > 1) {
      this.ws.broadcast({
        type: "compile:stdout",
        projectId: job.projectId,
        jobId: job.jobId,
        text: `\n[plume] ${profile.label} pass ${pass}/${passCount}\n`
      });
    }
    return this.runProcess(job, cwd, profile.command, profile.args, job.reason === "autosave" ? 60_000 : 120_000);
  }

  private async runBibliographyToolIfNeeded(job: CompileJob, cwd: string, rootFile: string, outputs: string[], preferBiber = false): Promise<void> {
    const log = await this.readLog(cwd, rootFile);
    const stem = path.basename(rootFile, path.extname(rootFile));
    if ((preferBiber || /run\s+Biber|Biber/i.test(log)) && (await this.fileExists(path.join(cwd, ".plume", "build", `${stem}.bcf`))) && (await commandExists("biber"))) {
      const result = await this.runProcess(job, cwd, "biber", ["--input-directory", ".plume/build", "--output-directory", ".plume/build", stem], 60_000);
      outputs.push(result.all ?? "");
      return;
    }
    if (/run\s+BibTeX|BibTeX/i.test(log) && (await this.fileExists(path.join(cwd, ".plume", "build", `${stem}.aux`))) && (await commandExists("bibtex"))) {
      const result = await this.runProcess(job, cwd, "bibtex", [path.join(".plume", "build", stem)], 60_000);
      outputs.push(result.all ?? "");
    }
  }

  private async runProcess(job: CompileJob, cwd: string, command: string, args: string[], timeout: number) {
    const subprocess = execa(command, args, {
      cwd,
      env: this.compileEnvironment(cwd),
      timeout,
      reject: false,
      all: true
    });
    this.activeProcesses.set(job.jobId, subprocess);
    this.attachProcessOutput(job, subprocess);
    return subprocess;
  }

  private attachProcessOutput(job: CompileJob, subprocess: ResultPromise): void {
    if (subprocess.all) {
      subprocess.all.on("data", (chunk) =>
        this.ws.broadcast({ type: "compile:stdout", projectId: job.projectId, jobId: job.jobId, text: String(chunk) })
      );
      return;
    }
    subprocess.stdout?.on("data", (chunk) => this.ws.broadcast({ type: "compile:stdout", projectId: job.projectId, jobId: job.jobId, text: String(chunk) }));
    subprocess.stderr?.on("data", (chunk) => this.ws.broadcast({ type: "compile:stderr", projectId: job.projectId, jobId: job.jobId, text: String(chunk) }));
  }

  private async needsAnotherLatexPass(projectRoot: string, rootFile: string): Promise<boolean> {
    const log = await this.readLog(projectRoot, rootFile);
    return /Rerun|undefined references?|Citation .* undefined|run\s+Biber|run\s+BibTeX|Label\(s\) may have changed/i.test(log);
  }

  private async needsBibliographyTool(projectRoot: string, rootFile: string): Promise<boolean> {
    const log = await this.readLog(projectRoot, rootFile);
    return /run\s+Biber|Biber|run\s+BibTeX|BibTeX/i.test(log);
  }

  private isLatexmkBibliographyFailure(output: string): boolean {
    return /bibtex main|Bibtex errors|I found no \\citation commands|I found no \\bibdata command|I found no \\bibstyle command/i.test(output);
  }

  private async directEngineProfileForLatexmk(projectRoot: string, rootContent: string, profile: CompileProfile, rootFile: string): Promise<CompileProfile> {
    const latexmkrc = await this.readLatexmkrc(projectRoot);
    if (profile.id === "latexmk-xelatex" || /\$pdf_mode\s*=\s*5\b|xelatex/i.test(latexmkrc) || /\\documentclass(?:\[[^\]]*])?\{sjtuthesis}/.test(rootContent)) {
      return buildCompileProfile("xelatex", rootFile);
    }
    if (/\$pdf_mode\s*=\s*4\b|lualatex/i.test(latexmkrc)) {
      return buildCompileProfile("lualatex", rootFile);
    }
    return buildCompileProfile("pdflatex", rootFile);
  }

  private async readLatexmkrc(projectRoot: string): Promise<string> {
    for (const fileName of [".latexmkrc", "latexmkrc"]) {
      try {
        return await fs.readFile(path.join(projectRoot, fileName), "utf8");
      } catch {
        // Try the next conventional latexmkrc name.
      }
    }
    return "";
  }

  private compileEnvironment(projectRoot: string): NodeJS.ProcessEnv {
    return {
      TEXINPUTS: `${path.join(projectRoot, "texmf")}//:${process.env.TEXINPUTS ?? ""}`
    };
  }

  private async fileExists(filePath: string): Promise<boolean> {
    try {
      await fs.access(filePath);
      return true;
    } catch {
      return false;
    }
  }

  private compilerError(error: string): string {
    if (/ENOENT/.test(error) || /not found/i.test(error)) {
      return "No local LaTeX compiler found. Install TeX Live, MacTeX, MiKTeX, or Tectonic, then restart Plume.";
    }
    if (/timed out/i.test(error)) {
      return "Compilation timed out and was stopped.";
    }
    return error;
  }

  private emitJob(job: CompileJob): void {
    this.ws.broadcast({ type: "compile:job", projectId: job.projectId, job });
  }

  private async withFallbackProfile(profile: ReturnType<typeof buildCompileProfile>, rootFile: string) {
    if (await commandExists(profile.command)) {
      return profile;
    }
    if (profile.id !== "tectonic" && (await commandExists("tectonic"))) {
      return buildCompileProfile("tectonic", rootFile);
    }
    return profile;
  }
}

async function commandExists(commandName: string): Promise<boolean> {
  const command = process.platform === "win32" ? "where" : "which";
  const result = await execa(command, [commandName], { reject: false });
  return result.exitCode === 0;
}
