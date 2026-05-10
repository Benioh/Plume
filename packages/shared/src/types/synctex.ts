export type ForwardSynctexInput = {
  sourceFile: string;
  line: number;
  column: number;
};

export type ForwardSynctexResult =
  | {
      ok: true;
      page: number;
      x: number;
      y: number;
      width: number;
      height: number;
    }
  | { ok: false; message: string };

export type InverseSynctexInput = {
  page: number;
  x: number;
  y: number;
};

export type InverseSynctexResult =
  | {
      ok: true;
      sourceFile: string;
      line: number;
      column: number;
    }
  | { ok: false; message: string };
