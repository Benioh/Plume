import { useEffect, useState } from "react";
import { FilePlus, FolderOpen, Upload } from "lucide-react";
import type { ProjectSummary } from "@plume/shared";
import { api } from "../../api/client";
import { useEditorStore } from "../../stores/editorStore";
import { useOverlayStore } from "../../stores/overlayStore";
import { useProjectStore } from "../../stores/projectStore";
import { Button, Modal, toast } from "../ui";
import { ProjectList } from "../project/ProjectList";

export function ProjectPickerDialog() {
  const overlay = useOverlayStore((s) => s.current);
  const open = overlay?.kind === "project-picker";
  const openOverlay = useOverlayStore((s) => s.open);
  const close = useOverlayStore((s) => s.close);
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = async () => {
    setLoading(true);
    try {
      setProjects(await api.listProjects());
    } catch {
      setProjects([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) void refresh();
  }, [open]);

  const openProject = async (project: ProjectSummary) => {
    try {
      await useProjectStore.getState().setProject(project);
      await useEditorStore.getState().openFile(project.rootFile).catch(() => undefined);
      close();
    } catch (error) {
      toast.error(`Open failed: ${(error as Error).message}`);
    }
  };

  const forget = async (project: ProjectSummary) => {
    try {
      await api.forgetProject(project.id);
      toast.info(`Removed ${project.name} from recent list`);
      await refresh();
    } catch (error) {
      toast.error(`Remove failed: ${(error as Error).message}`);
    }
  };

  return (
    <Modal
      open={open}
      onClose={close}
      title="Projects"
      size="lg"
      footer={
        <>
          <Button onClick={() => openOverlay({ kind: "create-project" })} leftIcon={<FilePlus size={13} />}>New</Button>
          <Button onClick={() => openOverlay({ kind: "open-path" })} leftIcon={<FolderOpen size={13} />}>Open path</Button>
          <Button onClick={() => openOverlay({ kind: "import-zip" })} leftIcon={<Upload size={13} />}>Import ZIP</Button>
          <span style={{ flex: 1 }} />
          <Button variant="primary" onClick={close}>Close</Button>
        </>
      }
    >
      <ProjectList
        projects={projects}
        loading={loading}
        onOpen={(project) => void openProject(project)}
        onForget={(project) => void forget(project)}
      />
    </Modal>
  );
}
