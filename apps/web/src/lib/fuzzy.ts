export type FuzzyMatch = {
  score: number;
  matched: number[];
};

/** Tiny subsequence-based fuzzy matcher. Higher score = better. Returns null if not matched. */
export function fuzzyMatch(query: string, text: string): FuzzyMatch | null {
  if (!query) return { score: 0, matched: [] };
  const q = query.toLowerCase();
  const t = text.toLowerCase();
  const matched: number[] = [];
  let qi = 0;
  let prevIndex = -1;
  let consecutive = 0;
  let score = 0;
  for (let i = 0; i < t.length && qi < q.length; i++) {
    if (t[i] === q[qi]) {
      matched.push(i);
      const isBoundary = i === 0 || /[\s/_\-.\\]/.test(t[i - 1]);
      score += 1 + (isBoundary ? 4 : 0) + consecutive * 2;
      if (prevIndex === i - 1) consecutive++;
      else consecutive = 0;
      prevIndex = i;
      qi++;
    }
  }
  if (qi < q.length) return null;
  score -= matched[0];
  return { score, matched };
}

export function highlightFuzzy(text: string, indices: number[]): Array<{ text: string; matched: boolean }> {
  if (!indices.length) return [{ text, matched: false }];
  const result: Array<{ text: string; matched: boolean }> = [];
  let cur = 0;
  let i = 0;
  while (i < text.length) {
    if (cur < indices.length && indices[cur] === i) {
      let end = i;
      while (cur < indices.length && indices[cur] === end) {
        cur++;
        end++;
      }
      result.push({ text: text.slice(i, end), matched: true });
      i = end;
    } else {
      const next = cur < indices.length ? indices[cur] : text.length;
      result.push({ text: text.slice(i, next), matched: false });
      i = next;
    }
  }
  return result;
}
