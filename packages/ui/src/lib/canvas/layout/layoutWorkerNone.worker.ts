// A worker that serves no engine: the app forgot to pass the import.
import { serveLayout } from "./index.js";

serveLayout({});
