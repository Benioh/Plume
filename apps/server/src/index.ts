import { getConfig } from "./config";
import { buildApp } from "./http/app";
import { logger } from "./logger";

const config = getConfig();
const app = await buildApp();

await app.listen({ host: config.host, port: config.port });
logger.info(`server listening on http://${config.host}:${config.port}`);
