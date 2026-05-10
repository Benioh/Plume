import { usePdfStore } from "./pdfState";

export function PdfSyncLayer({ page }: { page: number }) {
  const highlight = usePdfStore((state) => state.highlight);
  const scale = usePdfStore((state) => state.scale);
  if (!highlight || highlight.page !== page) {
    return null;
  }
  return (
    <div
      className="pdf-highlight"
      style={{
        left: highlight.x * scale,
        top: highlight.y * scale,
        width: highlight.width * scale,
        height: highlight.height * scale
      }}
    />
  );
}
