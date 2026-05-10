const SECRET_PATTERNS = [
  /api[_-]?key\s*[:=]\s*["']?[^"'\s]+/gi,
  /authorization\s*:\s*bearer\s+[a-z0-9._-]+/gi,
  /(sk-[a-z0-9_-]+)/gi,
  /([A-Za-z]:\\Users\\[^"\s]+)/g,
  /(\/Users\/[^"\s]+)/g,
  /(\/home\/[^"\s]+)/g
];

export function redact(input: unknown): string {
  const text = typeof input === "string" ? input : JSON.stringify(input);
  return SECRET_PATTERNS.reduce((value, pattern) => value.replace(pattern, "[redacted]"), text);
}

export const logger = {
  info(message: string, meta?: unknown) {
    console.info(`[plume] ${message}${meta ? ` ${redact(meta)}` : ""}`);
  },
  warn(message: string, meta?: unknown) {
    console.warn(`[plume] ${message}${meta ? ` ${redact(meta)}` : ""}`);
  },
  error(message: string, meta?: unknown) {
    console.error(`[plume] ${message}${meta ? ` ${redact(meta)}` : ""}`);
  }
};
