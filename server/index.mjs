import { config } from "dotenv";
import { fileURLToPath } from "url";
import { dirname, join } from "path";
import { startServer } from "./app.mjs";

config();

const __dirname = dirname(fileURLToPath(import.meta.url));
startServer({ dbPath: join(__dirname, "..", "data", "meze.db") });
