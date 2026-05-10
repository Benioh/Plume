export type SqliteHandle = {
  ready: boolean;
};

export function createSqliteHandle(): SqliteHandle {
  return { ready: false };
}
