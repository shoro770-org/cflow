import { loadConfig } from "./config/index.js";
import { buildApp } from "./http/app.js";

const config = loadConfig(process.env);
const app = await buildApp({ config, logSink: process.stdout });
await app.listen({ port: config.PORT, host: config.HOST });
