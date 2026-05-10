import { Decoration, type DecorationSet, EditorView, WidgetType } from "@codemirror/view";
import { type EditorState, RangeSetBuilder, StateField, type Extension } from "@codemirror/state";
import type { DiffHunk, FileDiff } from "@plume/shared";

export type DiffCallbacks = {
  onAcceptHunk: (hunkId: string) => void;
  onRejectHunk: (hunkId: string) => void;
};

class HunkHeaderWidget extends WidgetType {
  constructor(
    private hunk: DiffHunk,
    private callbacks: DiffCallbacks,
    private conflict: boolean
  ) {
    super();
  }

  toDOM(): HTMLElement {
    const wrap = document.createElement("div");
    wrap.className = "cm-diff-hunk-header";

    const stats = document.createElement("span");
    stats.className = "cm-diff-hunk-header__stats";
    const added = this.hunk.lines.filter((l) => l.type === "add").length;
    const removed = this.hunk.lines.filter((l) => l.type === "delete").length;
    stats.innerHTML = `<span class="added">+${added}</span><span class="removed">−${removed}</span>`;
    wrap.appendChild(stats);

    const spacer = document.createElement("span");
    spacer.className = "cm-diff-hunk-spacer";
    wrap.appendChild(spacer);

    if (this.conflict) {
      const tag = document.createElement("span");
      tag.className = "cm-diff-conflict";
      tag.textContent = "Conflict";
      wrap.appendChild(tag);
    }

    const accept = document.createElement("button");
    accept.type = "button";
    accept.className = "cm-diff-btn cm-diff-btn--accept";
    accept.textContent = "Accept";
    accept.disabled = this.conflict;
    accept.addEventListener("mousedown", (event) => {
      event.preventDefault();
      event.stopPropagation();
      this.callbacks.onAcceptHunk(this.hunk.id);
    });
    wrap.appendChild(accept);

    const reject = document.createElement("button");
    reject.type = "button";
    reject.className = "cm-diff-btn cm-diff-btn--reject";
    reject.textContent = "Reject";
    reject.addEventListener("mousedown", (event) => {
      event.preventDefault();
      event.stopPropagation();
      this.callbacks.onRejectHunk(this.hunk.id);
    });
    wrap.appendChild(reject);

    return wrap;
  }

  eq(other: HunkHeaderWidget): boolean {
    return other.hunk.id === this.hunk.id && other.conflict === this.conflict;
  }

  ignoreEvent(): boolean {
    return false;
  }
}

class AddedLineWidget extends WidgetType {
  constructor(private content: string) {
    super();
  }

  toDOM(): HTMLElement {
    const div = document.createElement("div");
    div.className = "cm-diff-line--add";
    div.textContent = this.content.length === 0 ? " " : this.content;
    return div;
  }

  eq(other: AddedLineWidget): boolean {
    return other.content === this.content;
  }
}

function clampLine(line: number, totalLines: number): number {
  if (line < 1) return 1;
  if (line > totalLines) return totalLines;
  return line;
}

function buildDecorations(state: EditorState, diff: FileDiff, callbacks: DiffCallbacks): DecorationSet {
  const doc = state.doc;
  const builder = new RangeSetBuilder<Decoration>();
  const conflict = !!diff.conflict;

  for (const hunk of diff.hunks) {
    const hasOldRange = hunk.oldLines > 0;
    const headerLineNumber = hasOldRange ? clampLine(hunk.oldStart, doc.lines) : clampLine(hunk.oldStart + 1, doc.lines);
    const headerPos = doc.line(headerLineNumber).from;

    builder.add(
      headerPos,
      headerPos,
      Decoration.widget({
        widget: new HunkHeaderWidget(hunk, callbacks, conflict),
        side: -10,
        block: true
      })
    );

    let lastDocPos = headerPos;
    let lastDocSide: 1 | -1 = -1;
    let oldLine = hasOldRange ? hunk.oldStart : hunk.oldStart;

    for (const ln of hunk.lines) {
      if (ln.type === "context") {
        const target = clampLine(oldLine, doc.lines);
        lastDocPos = doc.line(target).to;
        lastDocSide = 1;
        oldLine += 1;
      } else if (ln.type === "delete") {
        const target = clampLine(oldLine, doc.lines);
        const line = doc.line(target);
        builder.add(line.from, line.from, Decoration.line({ class: "cm-diff-line--delete" }));
        lastDocPos = line.to;
        lastDocSide = 1;
        oldLine += 1;
      } else {
        builder.add(
          lastDocPos,
          lastDocPos,
          Decoration.widget({
            widget: new AddedLineWidget(ln.content),
            side: lastDocSide,
            block: true
          })
        );
      }
    }
  }

  return builder.finish();
}

export function diffExtension(diff: FileDiff | undefined, callbacks: DiffCallbacks): Extension {
  if (!diff || diff.hunks.length === 0) {
    return [];
  }
  const field = StateField.define<DecorationSet>({
    create(state) {
      try {
        return buildDecorations(state, diff, callbacks);
      } catch {
        return Decoration.none;
      }
    },
    update(value, tr) {
      if (tr.docChanged) {
        return Decoration.none;
      }
      return value;
    },
    provide: (f) => EditorView.decorations.from(f)
  });
  return [field];
}
