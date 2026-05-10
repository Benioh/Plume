export type ServerConfig = {
  host: string;
  port: number;
};

export function getConfig(): ServerConfig {
  return {
    host: process.env.PLUME_HOST ?? "127.0.0.1",
    port: Number(process.env.PLUME_PORT ?? 43210)
  };
}
