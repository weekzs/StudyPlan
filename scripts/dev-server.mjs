import { spawn } from "node:child_process";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

const MIN_PORT = 45000;
const MAX_PORT = 65000;
const HOST = "127.0.0.1";
const TRIES = 80;

function randomPort() {
  return Math.floor(Math.random() * (MAX_PORT - MIN_PORT + 1)) + MIN_PORT;
}

function canUsePort(port) {
  return new Promise((resolve) => {
    const server = net.createServer();

    server.once("error", () => resolve(false));
    server.once("listening", () => {
      server.close(() => resolve(true));
    });
    server.listen(port, HOST);
  });
}

async function findOpenPort() {
  const attempted = new Set();

  for (let index = 0; index < TRIES; index += 1) {
    const port = randomPort();
    if (attempted.has(port)) {
      continue;
    }
    attempted.add(port);

    if (await canUsePort(port)) {
      return port;
    }
  }

  for (let port = MIN_PORT; port <= MAX_PORT; port += 1) {
    if (!attempted.has(port) && (await canUsePort(port))) {
      return port;
    }
  }

  throw new Error(`没有在 ${MIN_PORT}-${MAX_PORT} 范围内找到可用端口`);
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const viteBin = path.join(root, "node_modules", "vite", "bin", "vite.js");
const port = await findOpenPort();

console.log(`开发服务器端口: ${port}`);
console.log(`访问地址: http://${HOST}:${port}`);

const child = spawn(
  process.execPath,
  [viteBin, "--host", HOST, "--port", String(port), "--strictPort"],
  {
    cwd: root,
    env: { ...process.env, PORT: String(port) },
    stdio: "inherit",
  },
);

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    child.kill(signal);
  });
}

child.on("exit", (code, signal) => {
  if (signal) {
    process.exit(1);
  }
  process.exit(code ?? 0);
});
