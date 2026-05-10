import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as pdfjs from "pdfjs-dist";
import workerSrc from "pdfjs-dist/build/pdf.worker.mjs?url";
import { api, pdfUrl } from "../../api/client";
import { useCompileStore } from "../../stores/compileStore";
import { useEditorStore } from "../../stores/editorStore";
import { useProjectStore } from "../../stores/projectStore";
import { EmptyState, toast } from "../ui";
import { PdfPage } from "./PdfPage";
import { PdfLinkService, type PdfDestination } from "./PdfLinkService";
import { usePdfStore } from "./pdfState";

pdfjs.GlobalWorkerOptions.workerSrc = workerSrc;

const PDFJS_BASE_URL = import.meta.env.BASE_URL.replace(/\/?$/, "/");
const PDFJS_CMAP_URL = `${PDFJS_BASE_URL}cmaps/`;
const PDFJS_STANDARD_FONTS_URL = `${PDFJS_BASE_URL}standard_fonts/`;

type Size = { width: number; height: number };

export function PdfViewer() {
  const containerRef = useRef<HTMLDivElement>(null);
  const observerRef = useRef<IntersectionObserver | null>(null);
  const nodeMapRef = useRef<Map<number, HTMLElement>>(new Map());
  const internalPageRef = useRef<number>(1);
  const externalPageRef = useRef<number>(1);
  const scaleRef = useRef<number>(1);

  const project = useProjectStore((s) => s.project);
  const latest = useCompileStore((s) => s.latest);
  const page = usePdfStore((s) => s.page);
  const scale = usePdfStore((s) => s.scale);
  const setPage = usePdfStore((s) => s.setPage);
  const setPages = usePdfStore((s) => s.setPages);
  const setScale = usePdfStore((s) => s.setScale);

  const [doc, setDoc] = useState<pdfjs.PDFDocumentProxy | null>(null);
  const [baseSizes, setBaseSizes] = useState<Size[]>([]);
  const [visible, setVisible] = useState<Set<number>>(() => new Set([1]));
  const [message, setMessage] = useState<string | null>("Compile to preview PDF.");

  scaleRef.current = scale;

  // Load document.
  useEffect(() => {
    let cancelled = false;
    if (!project) {
      setDoc(null);
      setBaseSizes([]);
      setPages(0);
      setMessage("Open a project to preview.");
      return;
    }
    setDoc(null);
    setBaseSizes([]);
    setMessage("Loading PDF preview...");
    (async () => {
      try {
        const artifact = await api.pdfArtifactInfo(project.id);
        if (cancelled) return;
        if (!artifact.exists) {
          setDoc(null);
          setBaseSizes([]);
          setPages(0);
          setMessage(latest?.status === "failed" ? "Compilation failed and no PDF artifact is available." : "Compile to preview PDF.");
          return;
        }
        const url = pdfUrl(project.id, latest?.jobId ?? artifact.updatedAt);
        const loaded = await pdfjs.getDocument({
          url,
          cMapUrl: PDFJS_CMAP_URL,
          cMapPacked: true,
          standardFontDataUrl: PDFJS_STANDARD_FONTS_URL
        }).promise;
        if (cancelled) return;
        setDoc(loaded);
        setPages(loaded.numPages);
        const sizes: Size[] = await Promise.all(
          Array.from({ length: loaded.numPages }, async (_, i) => {
            const p = await loaded.getPage(i + 1);
            const v = p.getViewport({ scale: 1 });
            return { width: v.width, height: v.height };
          })
        );
        if (cancelled) return;
        setBaseSizes(sizes);
        setMessage(null);
      } catch {
        setDoc(null);
        setBaseSizes([]);
        setPages(0);
        if (latest?.status === "failed") {
          setMessage("Compilation failed. Recompile after fixing errors to refresh the PDF preview.");
        } else {
          setMessage("Could not load PDF preview. Recompile to refresh the artifact.");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [project, latest?.jobId, latest?.status, setPages]);

  // IntersectionObserver for visibility.
  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;
    const obs = new IntersectionObserver(
      (entries) => {
        setVisible((prev) => {
          const next = new Set(prev);
          for (const e of entries) {
            const num = Number((e.target as HTMLElement).dataset.page);
            if (Number.isNaN(num)) continue;
            if (e.isIntersecting) next.add(num);
            else next.delete(num);
          }
          return next;
        });
      },
      { root, rootMargin: "400px 0px 400px 0px", threshold: 0 }
    );
    observerRef.current = obs;
    return () => {
      obs.disconnect();
      observerRef.current = null;
    };
  }, [doc]);

  const registerNode = useCallback((pageNumber: number, node: HTMLElement | null) => {
    const obs = observerRef.current;
    const prev = nodeMapRef.current.get(pageNumber);
    if (prev && prev !== node && obs) obs.unobserve(prev);
    if (node) {
      nodeMapRef.current.set(pageNumber, node);
      obs?.observe(node);
    } else {
      nodeMapRef.current.delete(pageNumber);
    }
  }, []);

  const scrollToPageNumber = useCallback((pageNumber: number, y = 0) => {
    const targetPage = Math.max(1, Math.min(usePdfStore.getState().pages || pageNumber, pageNumber));
    internalPageRef.current = targetPage;
    externalPageRef.current = targetPage;
    setPage(targetPage);
    requestAnimationFrame(() => {
      const root = containerRef.current;
      const node = nodeMapRef.current.get(targetPage);
      if (!root || !node) return;
      const rootRect = root.getBoundingClientRect();
      const nodeRect = node.getBoundingClientRect();
      const top = root.scrollTop + nodeRect.top - rootRect.top + y - 16;
      root.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
    });
  }, [setPage]);

  const jumpToDestination = useCallback(async (destination: PdfDestination) => {
    if (!doc) return;
    const explicit = Array.isArray(destination) ? destination : await doc.getDestination(destination);
    if (!Array.isArray(explicit) || explicit.length === 0) return;
    const pageRef = explicit[0];
    const pageIndex = typeof pageRef === "number" ? pageRef : await doc.getPageIndex(pageRef as Parameters<typeof doc.getPageIndex>[0]);
    const pageNumber = pageIndex + 1;

    let y = 0;
    const top = explicit[3];
    if (typeof top === "number") {
      const targetPage = await doc.getPage(pageNumber);
      const viewport = targetPage.getViewport({ scale: scaleRef.current });
      const left = typeof explicit[2] === "number" ? explicit[2] : 0;
      y = Math.max(0, viewport.convertToViewportPoint(left, top)[1]);
    }
    scrollToPageNumber(pageNumber, y);
  }, [doc, scrollToPageNumber]);

  const linkService = useMemo(() => {
    if (!doc) return null;
    return new PdfLinkService(doc, {
      jumpToDestination,
      goToPage: (pageNumber) => scrollToPageNumber(pageNumber),
      getCurrentPage: () => internalPageRef.current,
      getRotation: () => 0
    });
  }, [doc, jumpToDestination, scrollToPageNumber]);

  // Track current page from scroll position (closest to viewport center).
  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;
    let raf = 0;
    const update = () => {
      const rect = root.getBoundingClientRect();
      const center = rect.top + rect.height / 2;
      let closest = internalPageRef.current;
      let best = Number.POSITIVE_INFINITY;
      for (const [num, node] of nodeMapRef.current) {
        const r = node.getBoundingClientRect();
        const d = Math.abs(r.top + r.height / 2 - center);
        if (d < best) {
          best = d;
          closest = num;
        }
      }
      if (closest !== internalPageRef.current) {
        internalPageRef.current = closest;
        externalPageRef.current = closest;
        setPage(closest);
      }
    };
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(update);
    };
    root.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      root.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, [setPage, doc]);

  // External page changes (e.g. forward sync) → scroll into view.
  useEffect(() => {
    if (!doc) return;
    if (page === internalPageRef.current) return;
    externalPageRef.current = page;
    internalPageRef.current = page;
    const node = nodeMapRef.current.get(page);
    if (node) node.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [page, doc]);

  // Cmd/Ctrl + Wheel = zoom.
  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;
    const onWheel = (event: WheelEvent) => {
      if (!(event.ctrlKey || event.metaKey)) return;
      event.preventDefault();
      const next = scaleRef.current * (event.deltaY > 0 ? 0.95 : 1.05);
      setScale(next);
    };
    root.addEventListener("wheel", onWheel, { passive: false });
    return () => root.removeEventListener("wheel", onWheel);
  }, [setScale]);

  // Keyboard navigation when container has focus.
  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "PageDown" || (event.key === " " && !event.shiftKey)) {
        event.preventDefault();
        const next = Math.min(usePdfStore.getState().pages || page + 1, page + 1);
        setPage(next);
      }
      if (event.key === "PageUp" || (event.key === " " && event.shiftKey)) {
        event.preventDefault();
        setPage(Math.max(1, page - 1));
      }
      if (event.key === "Home") {
        event.preventDefault();
        setPage(1);
      }
      if (event.key === "End") {
        event.preventDefault();
        setPage(usePdfStore.getState().pages || 1);
      }
      if ((event.metaKey || event.ctrlKey) && (event.key === "=" || event.key === "+")) {
        event.preventDefault();
        setScale(scaleRef.current + 0.1);
      }
      if ((event.metaKey || event.ctrlKey) && event.key === "-") {
        event.preventDefault();
        setScale(scaleRef.current - 0.1);
      }
      if ((event.metaKey || event.ctrlKey) && event.key === "0") {
        event.preventDefault();
        setScale(1);
      }
    };
    root.addEventListener("keydown", onKey);
    return () => root.removeEventListener("keydown", onKey);
  }, [page, setPage, setScale]);

  const inverseSync = async (event: React.MouseEvent<HTMLDivElement>, pageNumber: number) => {
    const target = (event.target as HTMLElement).closest("canvas");
    if (!target || !project) return;
    const rect = target.getBoundingClientRect();
    try {
      const result = await api.synctexInverse(project.id, {
        page: pageNumber,
        x: (event.clientX - rect.left) / scale,
        y: (event.clientY - rect.top) / scale
      });
      if (result.ok) {
        await useEditorStore.getState().openFile(result.sourceFile);
        useEditorStore.getState().setCursor(result.line, result.column);
        useEditorStore.getState().requestScroll(result.sourceFile, result.line, result.column);
        toast.info(`${result.sourceFile}:${result.line}`);
      }
    } catch {
      // ignore
    }
  };

  const pageList = useMemo(() => baseSizes.map((_, i) => i + 1), [baseSizes]);

  if (!doc && message) {
    return (
      <div className="pdf-viewer" tabIndex={0} ref={containerRef}>
        <EmptyState title="Preview" description={message} />
      </div>
    );
  }

  return (
    <div className="pdf-viewer" ref={containerRef} tabIndex={0} aria-label="PDF preview">
      <div className="pdf-pages">
        {doc && linkService &&
          pageList.map((pageNumber) => (
            <PdfPage
              key={pageNumber}
              pdf={doc}
              pageNumber={pageNumber}
              scale={scale}
              baseWidth={baseSizes[pageNumber - 1].width * scale}
              baseHeight={baseSizes[pageNumber - 1].height * scale}
              visible={visible.has(pageNumber)}
              registerNode={registerNode}
              onClick={inverseSync}
              linkService={linkService}
            />
          ))}
      </div>
    </div>
  );
}
