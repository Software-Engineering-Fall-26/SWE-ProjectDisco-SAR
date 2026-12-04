import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

// Own the server in this process so it can be closed without killing a shell
// process tree (which is unreliable in restricted Windows environments).
process.env.VITE_E2E_TEST = "true";
const server = await createServer({
  server: { host: "127.0.0.1", port: 4173, strictPort: true },
});
await server.listen();

const playwrightCli = fileURLToPath(
  new URL("../node_modules/@playwright/test/cli.js", import.meta.url),
);
const child = spawn(
  process.execPath,
  [playwrightCli, "test", ...process.argv.slice(2)],
  {
    env: { ...process.env, PLAYWRIGHT_EXTERNAL_SERVER: "true" },
    stdio: "inherit",
  },
);

const exitCode = await new Promise((resolve) => {
  child.on("error", (error) => {
    console.error("Could not start Playwright:", error);
    resolve(1);
  });
  child.on("exit", (code) => resolve(code ?? 1));
});
await server.close();
process.exitCode = exitCode;
