import { useEffect, useRef, useState } from "react";
import * as pdfjs from "pdfjs-dist";
import type { PdfLinkService } from "./PdfLinkService";
import { PdfSyncLayer } from "./PdfSyncLayer";

type PdfPageProps = {
  pdf: pdfjs.PDFDocumentProxy;
  pageNumber: number;
  scale: number;
  baseWidth: number;
  baseHeight: number;
  visible: boolean;
  registerNode: (page: number, node: HTMLElement | null) => void;
  onClick: (event: React.MouseEvent<HTMLDivElement>, pageNumber: number) => void;
  linkService: PdfLinkService;
};

export function PdfPage({ pdf, pageNumber, scale, baseWidth, baseHeight, visible, registerNode, onClick, linkService }: PdfPageProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const annotationRef = useRef<HTMLDivElement>(null);
  const taskRef = useRef<{ cancel(): void } | null>(null);
  const [renderedAt, setRenderedAt] = useState<number | null>(null);

  // Register/unregister with parent IntersectionObserver.
  useEffect(() => {
    registerNode(pageNumber, wrapRef.current);
    return () => registerNode(pageNumber, null);
  }, [pageNumber, registerNode]);

  // Render canvas when visible; clear when not.
  useEffect(() => {
    let cancelled = false;
    if (!visible) {
      taskRef.current?.cancel();
      taskRef.current = null;
      annotationRef.current?.replaceChildren();
      const canvas = canvasRef.current;
      if (canvas && renderedAt !== null) {
        const ctx = canvas.getContext("2d");
        ctx?.clearRect(0, 0, canvas.width, canvas.height);
        canvas.width = 1;
        canvas.height = 1;
        setRenderedAt(null);
      }
      return;
    }
    void (async () => {
      try {
        const page = await pdf.getPage(pageNumber);
        if (cancelled) return;
        const viewport = page.getViewport({ scale });
        const canvas = canvasRef.current;
        if (!canvas) return;
        const dpr = window.devicePixelRatio || 1;
        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        taskRef.current?.cancel();
        const task = page.render({ canvasContext: ctx, viewport });
        taskRef.current = task;
        const annotationDiv = annotationRef.current;
        if (annotationDiv) {
          annotationDiv.replaceChildren();
          const annotations = await page.getAnnotations({ intent: "display" });
          if (cancelled) return;
          const annotationLayer = new pdfjs.AnnotationLayer({
            div: annotationDiv,
            accessibilityManager: null,
            annotationCanvasMap: null,
            annotationEditorUIManager: null,
            page,
            viewport: viewport.clone({ dontFlip: true }),
            structTreeLayer: null
          });
          await annotationLayer.render({
            annotations,
            div: annotationDiv,
            page,
            viewport,
            linkService,
            renderForms: false
          });
        }
        await task.promise;
        if (!cancelled) setRenderedAt(Date.now());
      } catch (err) {
        const name = (err as { name?: string })?.name;
        if (name && name !== "RenderingCancelledException") {
          console.warn("PDF render failed", err);
        }
      } finally {
        taskRef.current = null;
      }
    })();
    return () => {
      cancelled = true;
      taskRef.current?.cancel();
      annotationRef.current?.replaceChildren();
    };
  }, [pdf, pageNumber, scale, visible, linkService]);

  return (
    <div
      ref={(node) => {
        wrapRef.current = node;
      }}
      data-page={pageNumber}
      className="pdf-page"
      style={{ width: baseWidth, height: baseHeight }}
      onClick={(event) => onClick(event, pageNumber)}
    >
      <canvas ref={canvasRef} style={{ display: renderedAt ? "block" : "none" }} />
      <div ref={annotationRef} className="annotationLayer" />
      {renderedAt === null && <div className="pdf-page__skeleton" aria-hidden />}
      <span className="pdf-page__num">{pageNumber}</span>
      <PdfSyncLayer page={pageNumber} />
    </div>
  );
}
