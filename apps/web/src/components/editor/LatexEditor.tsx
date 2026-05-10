import { useEffect, useRef } from "react";
import {
  EditorView,
  drawSelection,
  dropCursor,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
  rectangularSelection
} from "@codemirror/view";
import { Compartment, EditorState } from "@codemirror/state";
import { defaultKeymap, history, historyKeymap, indentWithTab } from "@codemirror/commands";
import { highlightSelectionMatches, search, searchKeymap } from "@codemirror/search";
import {
  autocompletion,
  closeBrackets,
  closeBracketsKeymap,
  completionKeymap,
  type CompletionContext,
  type CompletionResult
} from "@codemirror/autocomplete";
import {
  bracketMatching,
  defaultHighlightStyle,
  foldGutter,
  foldKeymap,
  indentOnInput,
  StreamLanguage,
  syntaxHighlighting
} from "@codemirror/language";
import { stex } from "@codemirror/legacy-modes/mode/stex";
import { forceLinting, linter, lintGutter, lintKeymap, type Diagnostic as CmDiagnostic } from "@codemirror/lint";
import { api } from "../../api/client";
import { useActiveConversation, useAiStore } from "../../stores/aiStore";
import { useCompileStore } from "../../stores/compileStore";
import { useEditorStore } from "../../stores/editorStore";
import { useProjectStore } from "../../stores/projectStore";
import { usePdfStore } from "../pdf/pdfState";
import { toast } from "../ui";
import { diffExtension } from "./DiffDecorations";

const LATEX_COMMANDS = [
  "\\section", "\\subsection", "\\subsubsection", "\\paragraph", "\\chapter",
  "\\begin", "\\end", "\\item", "\\label", "\\ref", "\\eqref", "\\autoref", "\\cref",
  "\\cite", "\\citep", "\\citet", "\\textbf", "\\textit", "\\emph", "\\underline",
  "\\includegraphics", "\\input", "\\include", "\\bibliography", "\\bibliographystyle",
  "\\maketitle", "\\title", "\\author", "\\date", "\\abstract", "\\tableofcontents",
  "\\caption", "\\centering", "\\footnote", "\\hspace", "\\vspace", "\\newline",
  "\\frac", "\\sqrt", "\\sum", "\\int", "\\lim", "\\infty", "\\to", "\\cdot",
  "\\alpha", "\\beta", "\\gamma", "\\delta", "\\epsilon", "\\theta", "\\lambda", "\\mu",
  "\\pi", "\\sigma", "\\phi", "\\omega", "\\Delta", "\\Sigma", "\\Omega"
];

const ENVIRONMENTS = [
  "document", "abstract", "figure", "table", "tabular", "equation", "align",
  "itemize", "enumerate", "description", "proof", "theorem", "lemma", "corollary",
  "definition", "remark", "example", "verbatim", "lstlisting", "minipage", "center"
];

function latexCompletions(context: CompletionContext): CompletionResult | null {
  const cmd = context.matchBefore(/\\[A-Za-z@]*/);
  if (cmd && !(cmd.from === cmd.to && !context.explicit)) {
    return {
      from: cmd.from,
      options: LATEX_COMMANDS.map((c) => ({ label: c, type: "keyword" }))
    };
  }
  const env = context.matchBefore(/\\(?:begin|end)\{[A-Za-z@]*/);
  if (env) {
    const braceIdx = env.text.indexOf("{");
    return {
      from: env.from + braceIdx + 1,
      options: ENVIRONMENTS.map((e) => ({ label: e, type: "type" }))
    };
  }
  return null;
}

const plumeTheme = EditorView.theme(
  {
    "&": { fontFamily: "var(--font-mono)" },
    ".cm-scroller": { fontFamily: "inherit", lineHeight: "1.55" },
    ".cm-content": { padding: "8px 0" },
    ".cm-gutters": { backgroundColor: "var(--color-bg)", borderRight: "1px solid var(--color-border)", color: "var(--color-text-soft)" }
  },
  { dark: false }
);

export function LatexEditor() {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const langCompartment = useRef(new Compartment());
  const diffCompartment = useRef(new Compartment());
  const currentFile = useEditorStore((s) => s.currentFile);
  const editorContent = useEditorStore((s) => s.content);
  const diagnostics = useEditorStore((s) => s.diagnostics);
  const pendingScroll = useEditorStore((s) => s.pendingScroll);
  const diff = useActiveConversation()?.diff;

  useEffect(() => {
    if (!hostRef.current) return;

    const initialDoc = useEditorStore.getState().content;
    const initialFile = useEditorStore.getState().currentFile ?? "";
    const language = languageFor(initialFile);

    const latexLinter = linter((view) => {
      const file = useEditorStore.getState().currentFile;
      const list = useEditorStore.getState().diagnostics;
      const doc = view.state.doc;
      return list
        .filter((d) => !d.filePath || d.filePath === file)
        .map<CmDiagnostic>((d) => {
          const lineNum = Math.max(1, Math.min(doc.lines, d.line ?? 1));
          const line = doc.line(lineNum);
          const from = Math.min(line.from + Math.max(0, (d.column ?? 1) - 1), line.to);
          return {
            from,
            to: line.to,
            severity: d.severity === "error" ? "error" : "warning",
            message: d.message
          };
        });
    }, { delay: 200 });

    const view = new EditorView({
      parent: hostRef.current,
      state: EditorState.create({
        doc: initialDoc,
        extensions: [
          lineNumbers(),
          highlightActiveLineGutter(),
          highlightActiveLine(),
          foldGutter(),
          dropCursor(),
          drawSelection(),
          rectangularSelection(),
          history(),
          bracketMatching(),
          closeBrackets(),
          indentOnInput(),
          highlightSelectionMatches(),
          search({ top: true }),
          autocompletion({ override: [latexCompletions] }),
          syntaxHighlighting(defaultHighlightStyle, { fallback: true }),
          lintGutter(),
          latexLinter,
          plumeTheme,
          EditorView.lineWrapping,
          langCompartment.current.of(language ? StreamLanguage.define(language) : []),
          diffCompartment.current.of([]),
          keymap.of([
            ...closeBracketsKeymap,
            ...defaultKeymap,
            ...searchKeymap,
            ...historyKeymap,
            ...foldKeymap,
            ...completionKeymap,
            ...lintKeymap,
            indentWithTab,
            { key: "Mod-s", run: () => { void useEditorStore.getState().save(); return true; } },
            { key: "Mod-Enter", run: () => { void useCompileStore.getState().compile("manual"); return true; } }
          ]),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) {
              useEditorStore.getState().setContent(update.state.doc.toString());
              maybeAutoCompile();
            }
            if (update.selectionSet) {
              const head = update.state.selection.main.head;
              const line = update.state.doc.lineAt(head);
              useEditorStore.getState().setCursor(line.number, head - line.from + 1);
            }
          }),
          EditorView.domEventHandlers({
            dblclick(_event, view) {
              void runForwardSync(view);
              return false;
            },
            click(event, view) {
              if (event.metaKey || event.ctrlKey) {
                void runForwardSync(view);
                return false;
              }
              return false;
            }
          })
        ]
      })
    });

    viewRef.current = view;
    return () => {
      view.destroy();
      viewRef.current = null;
    };
  }, []);

  // Keep CodeMirror aligned with external store updates, such as accepting an AI patch.
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const cur = view.state.doc.toString();
    if (cur === editorContent) return;
    view.dispatch({
      changes: { from: 0, to: view.state.doc.length, insert: editorContent }
    });
  }, [editorContent]);

  // Switch document when current file changes.
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const newDoc = useEditorStore.getState().content;
    const cur = view.state.doc.toString();
    if (cur !== newDoc) {
      view.dispatch({
        changes: { from: 0, to: view.state.doc.length, insert: newDoc }
      });
    }
    const language = languageFor(currentFile ?? "");
    view.dispatch({
      effects: langCompartment.current.reconfigure(language ? StreamLanguage.define(language) : [])
    });
    if (currentFile) {
      const vs = useEditorStore.getState().viewState[currentFile];
      if (vs) {
        const lineNum = Math.max(1, Math.min(view.state.doc.lines, vs.line));
        const lineInfo = view.state.doc.line(lineNum);
        const pos = Math.min(lineInfo.from + Math.max(0, vs.column - 1), lineInfo.to);
        view.dispatch({
          selection: { anchor: pos },
          effects: EditorView.scrollIntoView(pos, { y: "center" })
        });
      } else {
        view.dispatch({ selection: { anchor: 0 } });
        view.scrollDOM.scrollTop = 0;
      }
      view.focus();
    }
  }, [currentFile]);

  // Re-run linter on diagnostic changes.
  useEffect(() => {
    const view = viewRef.current;
    if (view) forceLinting(view);
  }, [diagnostics]);

  // Inline diff decorations for the active file.
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const fileDiff = currentFile ? diff?.files.find((f) => f.path === currentFile) : undefined;
    const extension = diffExtension(fileDiff, {
      onAcceptHunk: (hunkId) => {
        const activeId = useAiStore.getState().activeId;
        if (!activeId || !currentFile) return;
        void useAiStore.getState().acceptHunk(activeId, currentFile, hunkId).catch((e: Error) => toast.error(e.message));
      },
      onRejectHunk: (hunkId) => {
        const activeId = useAiStore.getState().activeId;
        if (!activeId || !currentFile) return;
        void useAiStore.getState().rejectHunk(activeId, currentFile, hunkId).catch((e: Error) => toast.error(e.message));
      }
    });
    view.dispatch({ effects: diffCompartment.current.reconfigure(extension) });
  }, [diff, currentFile, editorContent]);

  // External scroll-to-line requests (from InlineDiffCard / DiffBanner).
  useEffect(() => {
    const view = viewRef.current;
    if (!view || !pendingScroll) return;
    if (pendingScroll.filePath !== currentFile) return;
    const total = view.state.doc.lines;
    if (total === 0) return;
    const ln = Math.max(1, Math.min(total, pendingScroll.line));
    const line = view.state.doc.line(ln);
    const pos = Math.min(line.from + Math.max(0, (pendingScroll.column ?? 1) - 1), line.to);
    view.dispatch({
      selection: { anchor: pos },
      effects: EditorView.scrollIntoView(pos, { y: "center" })
    });
    useEditorStore.getState().clearPendingScroll();
  }, [pendingScroll, currentFile]);

  return (
    <div style={{ position: "relative", height: "100%" }}>
      <div
        ref={hostRef}
        className="cm-host"
        style={{ height: "100%", visibility: currentFile ? "visible" : "hidden" }}
      />
      {!currentFile && (
        <div
          className="empty-state"
          style={{ position: "absolute", inset: 0, height: "100%", background: "var(--color-bg)" }}
        >
          <h3 className="empty-state__title">No file open</h3>
          <p className="empty-state__desc">
            Pick a file from the sidebar, or press <span className="kbd">⌘</span><span className="kbd">P</span> to open one.
          </p>
        </div>
      )}
    </div>
  );
}

function languageFor(path: string) {
  if (path.endsWith(".tex") || path.endsWith(".sty") || path.endsWith(".cls")) return stex;
  return null;
}

let autoCompileTimer: number | undefined;
function maybeAutoCompile() {
  if (!useCompileStore.getState().autoCompile) return;
  window.clearTimeout(autoCompileTimer);
  autoCompileTimer = window.setTimeout(async () => {
    try {
      await useEditorStore.getState().save();
      await useCompileStore.getState().compile("autosave");
    } catch { /* swallow */ }
  }, 1500);
}

async function runForwardSync(view: EditorView) {
  const project = useProjectStore.getState().project;
  const file = useEditorStore.getState().currentFile;
  if (!project || !file) return;
  const head = view.state.selection.main.head;
  const line = view.state.doc.lineAt(head);
  try {
    const result = await api.synctexForward(project.id, {
      sourceFile: file,
      line: line.number,
      column: head - line.from + 1
    });
    if (result.ok) {
      usePdfStore.getState().setPage(result.page);
      usePdfStore.getState().setHighlight(result);
      toast.info(`Jumped to page ${result.page}`);
    } else {
      toast.warning("SyncTeX result unavailable; recompile to refresh.");
    }
  } catch (e) {
    toast.error(`SyncTeX failed: ${(e as Error).message}`);
  }
}
