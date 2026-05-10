import { ChevronLeft, ChevronRight, Download, ZoomIn, ZoomOut } from "lucide-react";
import { useState, useEffect } from "react";
import { IconButton, Select } from "../ui";
import { usePdfStore } from "./pdfState";
import { useCompileStore } from "../../stores/compileStore";
import { useProjectStore } from "../../stores/projectStore";
import { pdfUrl } from "../../api/client";

const ZOOM_OPTIONS = [
  { value: "fit-width", label: "Fit width" },
  { value: "0.5", label: "50%" },
  { value: "0.75", label: "75%" },
  { value: "1", label: "100%" },
  { value: "1.25", label: "125%" },
  { value: "1.5", label: "150%" },
  { value: "2", label: "200%" }
];

export function PdfToolbar() {
  const page = usePdfStore((s) => s.page);
  const pages = usePdfStore((s) => s.pages);
  const scale = usePdfStore((s) => s.scale);
  const setPage = usePdfStore((s) => s.setPage);
  const setScale = usePdfStore((s) => s.setScale);
  const project = useProjectStore((s) => s.project);
  const latest = useCompileStore((s) => s.latest);
  const [draftPage, setDraftPage] = useState(String(page));

  useEffect(() => setDraftPage(String(page)), [page]);

  return (
    <div className="pdf-toolbar">
      <IconButton icon={<ChevronLeft size={15} />} label="Previous page" size="sm" disabled={page <= 1} onClick={() => setPage(Math.max(1, page - 1))} />
      <input
        className="pdf-page-input"
        value={draftPage}
        onChange={(e) => setDraftPage(e.target.value.replace(/[^0-9]/g, ""))}
        onBlur={() => {
          const next = Math.max(1, Math.min(pages || 1, Number(draftPage) || 1));
          setPage(next);
          setDraftPage(String(next));
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
        }}
        aria-label="Page number"
      />
      <span className="muted">of {pages || "–"}</span>
      <IconButton icon={<ChevronRight size={15} />} label="Next page" size="sm" disabled={pages > 0 && page >= pages} onClick={() => setPage(Math.min(pages || page + 1, page + 1))} />

      <span className="toolbar-spacer" />

      <IconButton icon={<ZoomOut size={14} />} label="Zoom out" size="sm" onClick={() => setScale(Math.max(0.4, scale - 0.1))} />
      <Select
        className="pdf-zoom-select"
        value={String(scale)}
        onChange={(e) => {
          const v = e.target.value;
          if (v === "fit-width") setScale(1.2);
          else setScale(Number(v));
        }}
        aria-label="Zoom level"
      >
        {ZOOM_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>{opt.label}</option>
        ))}
      </Select>
      <IconButton icon={<ZoomIn size={14} />} label="Zoom in" size="sm" onClick={() => setScale(scale + 0.1)} />

      {project && latest?.status === "success" && (
        <a className="btn btn--icon btn--icon-sm" href={pdfUrl(project.id, latest.jobId)} download={`${project.name}.pdf`} title="Download PDF">
          <Download size={14} />
        </a>
      )}
    </div>
  );
}
