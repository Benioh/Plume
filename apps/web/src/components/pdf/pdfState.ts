import { create } from "zustand";
import { persist } from "zustand/middleware";

type Highlight = { page: number; x: number; y: number; width: number; height: number };

type PdfState = {
  page: number;
  pages: number;
  scale: number;
  highlight?: Highlight;
  setPage(page: number): void;
  setPages(pages: number): void;
  setScale(scale: number): void;
  setHighlight(highlight?: Highlight): void;
  clearHighlight(): void;
};

export const usePdfStore = create<PdfState>()(
  persist(
    (set) => ({
      page: 1,
      pages: 0,
      scale: 1.1,
      setPage(page) {
        set({ page });
      },
      setPages(pages) {
        set({ pages });
      },
      setScale(scale) {
        set({ scale: Math.max(0.4, Math.min(4, scale)) });
      },
      setHighlight(highlight) {
        set({ highlight });
      },
      clearHighlight() {
        set({ highlight: undefined });
      }
    }),
    {
      name: "plume.pdf.v1",
      partialize: (s) => ({ scale: s.scale })
    }
  )
);
