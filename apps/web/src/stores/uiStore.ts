import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { SearchResult } from "@plume/shared";

export type SidebarView = "files" | "search" | "outline";
export type DrawerTab = "compile" | "diagnostics" | "agent";

type UiState = {
  view: SidebarView;
  drawerOpen: boolean;
  drawerTab: DrawerTab;
  pdfCollapsed: boolean;
  searchQuery: string;
  searchResults: SearchResult[];
  setView(view: SidebarView): void;
  setDrawerOpen(open: boolean): void;
  toggleDrawer(): void;
  openDrawer(tab: DrawerTab): void;
  setDrawerTab(tab: DrawerTab): void;
  setSearchQuery(query: string): void;
  setSearchResults(results: SearchResult[]): void;
  togglePdf(): void;
  setPdfCollapsed(collapsed: boolean): void;
};

export const useUiStore = create<UiState>()(
  persist(
    (set, get) => ({
      view: "files",
      drawerOpen: false,
      drawerTab: "compile",
      pdfCollapsed: false,
      searchQuery: "",
      searchResults: [],
      setView(view) {
        set({ view });
      },
      setDrawerOpen(open) {
        set({ drawerOpen: open });
      },
      toggleDrawer() {
        set({ drawerOpen: !get().drawerOpen });
      },
      openDrawer(tab) {
        set({ drawerOpen: true, drawerTab: tab });
      },
      setDrawerTab(tab) {
        set({ drawerTab: tab, drawerOpen: true });
      },
      setSearchQuery(searchQuery) {
        set({ searchQuery });
      },
      setSearchResults(results) {
        set({ searchResults: results });
      },
      togglePdf() {
        set({ pdfCollapsed: !get().pdfCollapsed });
      },
      setPdfCollapsed(pdfCollapsed) {
        set({ pdfCollapsed });
      }
    }),
    {
      name: "plume.ui.v1",
      partialize: (state) => ({
        view: state.view,
        drawerOpen: state.drawerOpen,
        drawerTab: state.drawerTab,
        pdfCollapsed: state.pdfCollapsed
      })
    }
  )
);
