import { Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { SearchResult } from "@plume/shared";
import { Input, EmptyState } from "../ui";
import { api } from "../../api/client";
import { useEditorStore } from "../../stores/editorStore";
import { useProjectStore } from "../../stores/projectStore";
import { useUiStore } from "../../stores/uiStore";

export function SearchView() {
  const project = useProjectStore((s) => s.project);
  const query = useUiStore((s) => s.searchQuery);
  const setQuery = useUiStore((s) => s.setSearchQuery);
  const results = useUiStore((s) => s.searchResults);
  const setResults = useUiStore((s) => s.setSearchResults);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!project || !query.trim()) {
      setResults([]);
      return;
    }
    const id = window.setTimeout(async () => {
      setPending(true);
      try {
        setResults(await api.search(project.id, query));
      } finally {
        setPending(false);
      }
    }, 250);
    return () => window.clearTimeout(id);
  }, [project, query, setResults]);

  const grouped = useMemo(() => {
    const map = new Map<string, SearchResult[]>();
    for (const r of results) {
      if (!map.has(r.path)) map.set(r.path, []);
      map.get(r.path)!.push(r);
    }
    return Array.from(map.entries());
  }, [results]);

  return (
    <div className="sidebar">
      <header className="sidebar-header">Search</header>
      <div className="search-input-wrap">
        <span className="search-icon"><Search size={14} /></span>
        <Input
          placeholder="Search project…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoFocus
        />
      </div>
      <div className="sidebar-body">
        {!project ? (
          <EmptyState title="Open a project" description="Search is scoped to the current project." />
        ) : !query.trim() ? (
          <EmptyState icon={<Search size={20} />} title="Type to search" description="Search project files for matching text." />
        ) : pending && !results.length ? (
          <div className="muted" style={{ padding: 12 }}>Searching…</div>
        ) : !results.length ? (
          <div className="muted" style={{ padding: 12 }}>No matches.</div>
        ) : (
          grouped.map(([path, rows]) => (
            <div key={path}>
              <div className="search-result-group" title={path}>{path}</div>
              {rows.map((r) => (
                <div
                  key={`${r.path}:${r.line}:${r.preview}`}
                  className="search-result"
                  onClick={() => {
                    useEditorStore.getState().openFile(r.path);
                    useEditorStore.getState().setCursor(r.line, 1);
                  }}
                >
                  <span className="search-result__line">{r.line}</span>
                  <span className="search-result__preview">{r.preview}</span>
                </div>
              ))}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
