import { useEffect, useState } from "react";
import { FilePlus, FolderOpen, Upload } from "lucide-react";
import type { ProjectSummary } from "@plume/shared";
import { api } from "../../api/client";
import { useEditorStore } from "../../stores/editorStore";
import { useProjectStore } from "../../stores/projectStore";
import { useOverlayStore } from "../../stores/overlayStore";
import { Button, toast } from "../ui";
import { ProjectList } from "../project/ProjectList";

export function Welcome() {
  const openOverlay = useOverlayStore((s) => s.open);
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
    void refresh();
  }, []);

  const openProject = async (project: ProjectSummary) => {
    try {
      await useProjectStore.getState().setProject(project);
      await useEditorStore.getState().openFile(project.rootFile).catch(() => undefined);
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
    <div className="welcome">
      <div className="project-dashboard">
        <div className="project-dashboard__header">
          <div>
            <h1>Projects</h1>
            <p>Open a saved paper project or create a new one.</p>
          </div>
          <div className="project-dashboard__actions">
            <Button variant="primary" leftIcon={<FilePlus size={14} />} onClick={() => openOverlay({ kind: "create-project" })}>
              New
            </Button>
            <Button leftIcon={<FolderOpen size={14} />} onClick={() => openOverlay({ kind: "open-path" })}>
              Open path
            </Button>
            <Button leftIcon={<Upload size={14} />} onClick={() => openOverlay({ kind: "import-zip" })}>
              Import ZIP
            </Button>
          </div>
        </div>
        <ProjectList
          projects={projects}
          loading={loading}
          onOpen={(project) => void openProject(project)}
          onForget={(project) => void forget(project)}
        />
      </div>
    </div>
  );
}
