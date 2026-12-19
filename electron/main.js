const { app, BrowserWindow, shell, dialog } = require("electron");
const { pathToFileURL } = require("url");
const http = require("http");
const fs   = require("fs");
const path = require("path");

const WIDTH  = 390;
const HEIGHT = 844;

// ─── Load .env (packaged mode reads from resourcesPath) ───────────────────────

function loadEnv() {
  const envPath = app.isPackaged
    ? path.join(process.resourcesPath, ".env")
    : path.join(__dirname, "..", ".env");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf8").split("\n")) {
    const eq = line.indexOf("=");
    if (eq > 0) process.env[line.slice(0, eq).trim()] = line.slice(eq + 1).trim();
  }
}

// ─── API + database on :3001 (packaged mode only) ─────────────────────────────
// Same module as `pnpm dev` (server/app.mjs). The database lives in the per-user
// app data folder so it survives updates: ~/Library/Application Support/Meze/meze.db

async function startApi() {
  const { startServer } = await import(pathToFileURL(path.join(__dirname, "..", "server", "app.mjs")).href);
  const dataDir = process.env.MEZE_DATA_DIR || path.join(app.getPath("appData"), "Meze");
  startServer({ dbPath: path.join(dataDir, "meze.db") });
}

// ─── Static file server on :8081 (packaged mode only) ────────────────────────

const MIME = {
  ".html": "text/html", ".js": "application/javascript",
  ".css": "text/css",   ".json": "application/json",
  ".png": "image/png",  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml", ".ico": "image/x-icon",
  ".ttf": "font/ttf",   ".woff": "font/woff", ".woff2": "font/woff2",
};

function startStaticServer() {
  const distDir = path.join(process.resourcesPath, "dist");
  const server  = http.createServer((req, res) => {
    let filePath = path.join(distDir, req.url.split("?")[0]);
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      filePath = path.join(distDir, "index.html");
    }
    fs.readFile(filePath, (err, content) => {
      if (err) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { "Content-Type": MIME[path.extname(filePath)] || "application/octet-stream" });
      res.end(content);
    });
  });
  server.listen(8081);
}

// ─── Window ───────────────────────────────────────────────────────────────────

function createWindow() {
  const win = new BrowserWindow({
    width:  WIDTH,
    height: HEIGHT,
    resizable: false,
    titleBarStyle: "hiddenInset",
    title: "Meze",
    backgroundColor: "#f7f3ee",
    webPreferences: { nodeIntegration: false, contextIsolation: true },
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: "deny" };
  });

  function tryLoad() {
    win.loadURL("http://localhost:8081").catch(() => setTimeout(tryLoad, 1000));
  }
  tryLoad();
}

// ─── Boot ─────────────────────────────────────────────────────────────────────

loadEnv();

app.whenReady().then(async () => {
  if (app.isPackaged) {
    try {
      await startApi();
    } catch (e) {
      dialog.showErrorBox("Meze couldn't start its database", String(e && e.stack || e));
      app.quit();
      return;
    }
    startStaticServer();
  }
  createWindow();
});

app.on("window-all-closed", () => app.quit());
