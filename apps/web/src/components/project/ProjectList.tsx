import { Clock3, FileText, Trash2 } from "lucide-react";
import type { ProjectSummary } from "@plume/shared";
import { IconButton } from "../ui";

type ProjectListProps = {
  projects: ProjectSummary[];
  loading?: boolean;
  onOpen(project: ProjectSummary): void;
  onForget?(project: ProjectSummary): void;
};

export function ProjectList({ projects, loading, onOpen, onForget }: ProjectListProps) {
  if (loading) {
    return (
      <div className="project-table project-table--empty">
        <Clock3 size={16} />
        <span>Loading projects...</span>
      </div>
    );
  }

  if (projects.length === 0) {
    return (
      <div className="project-table project-table--empty">
        <FileText size={16} />
        <span>No saved projects yet.</span>
      </div>
    );
  }

  return (
    <div className="project-table" role="table" aria-label="Projects">
      <div className="project-table__head" role="row">
        <span>Project</span>
        <span>Last modified</span>
        <span>Last opened</span>
        <span />
      </div>
      {projects.map((project) => (
        <div className="project-table__row" role="row" key={project.id}>
          <button
            type="button"
            className="project-table__open"
            onClick={() => onOpen(project)}
            title={project.displayPath}
          >
            <span className="project-table__icon"><FileText size={15} /></span>
            <span className="project-table__title">{project.name}</span>
            <span className="project-table__path">{project.displayPath}</span>
          </button>
          <span className="project-table__time">{formatProjectTime(project.updatedAt)}</span>
          <span className="project-table__time">{formatProjectTime(project.lastOpenedAt)}</span>
          {onForget ? (
            <IconButton
              icon={<Trash2 size={13} />}
              label={`Remove ${project.name} from list`}
              size="sm"
              onClick={() => onForget(project)}
            />
          ) : (
            <span />
          )}
        </div>
      ))}
    </div>
  );
}

export function formatProjectTime(value?: string): string {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleString([], {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}
