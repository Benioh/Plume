import { PdfToolbar } from "../pdf/PdfToolbar";
import { PdfViewer } from "../pdf/PdfViewer";

export function PdfPane() {
  return (
    <aside className="pdf-pane" aria-label="PDF preview">
      <PdfToolbar />
      <PdfViewer />
    </aside>
  );
}
