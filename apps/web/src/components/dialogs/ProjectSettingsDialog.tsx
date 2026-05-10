import { useEffect, useState } from "react";
import type { CompileProfileId } from "@plume/shared";
import { api } from "../../api/client";
import { Button, Field, Input, Modal, Select, toast } from "../ui";
import { useOverlayStore } from "../../stores/overlayStore";
import { useProjectStore } from "../../stores/projectStore";
import { useCompileStore } from "../../stores/compileStore";

const PROFILES: CompileProfileId[] = [
  "pdflatex",
  "xelatex",
  "lualatex",
  "latexmk-pdf",
  "latexmk-xelatex",
  "tectonic"
];

export function ProjectSettingsDialog() {
  const overlay = useOverlayStore((s) => s.current);
  const open = overlay?.kind === "project-settings";
  const close = useOverlayStore((s) => s.close);
  const project = useProjectStore((s) => s.project);
  const setProject = useProjectStore((s) => s.setProject);
  const autoCompile = useCompileStore((s) => s.autoCompile);
  const toggleAutoCompile = useCompileStore((s) => s.toggleAutoCompile);

  const [rootFile, setRootFile] = useState(project?.rootFile ?? "main.tex");
  const [profile, setProfile] = useState<CompileProfileId>(project?.compileProfile ?? "pdflatex");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open && project) {
      setRootFile(project.rootFile);
      setProfile(project.compileProfile);
    }
  }, [open, project]);

  if (!project) return null;

  const submit = async () => {
    setBusy(true);
    try {
      const updated = await api.updateProjectSettings(project.id, {
        rootFile,
        compileProfile: profile
      });
      await setProject(updated);
      toast.success("Settings updated");
      close();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={close}
      title="Project settings"
      size="md"
      footer={
        <>
          <Button onClick={close}>Cancel</Button>
          <Button variant="primary" onClick={() => void submit()} disabled={busy}>Save</Button>
        </>
      }
    >
      <Field label="Root TeX file" hint="The file passed to the compiler.">
        <Input value={rootFile} onChange={(e) => setRootFile(e.target.value)} placeholder="main.tex" />
      </Field>
      <Field label="Compile profile">
        <Select value={profile} onChange={(e) => setProfile(e.target.value as CompileProfileId)}>
          {PROFILES.map((p) => (
            <option key={p} value={p}>{p}</option>
          ))}
        </Select>
      </Field>
      <label className="row" style={{ marginTop: 4 }}>
        <input type="checkbox" checked={autoCompile} onChange={() => toggleAutoCompile()} />
        <span>Auto-compile on edit</span>
      </label>
    </Modal>
  );
}
