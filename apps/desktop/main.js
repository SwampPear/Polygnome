const { app, BrowserWindow } = require("electron");
const { spawn } = require("child_process");
const fs = require("fs");
const http = require("http");
const path = require("path");

let apiProcess = null;
let frontendServer = null;

const resolveIconPath = () => {
  const candidates = [
    path.join(__dirname, "assets", "icon.png"),
    path.join(__dirname, "icons", "icon.png")
  ];

  return candidates.find(candidate => fs.existsSync(candidate));
};

const createWindow = (url, apiBaseUrl, iconPath) => {
  const mainWindow = new BrowserWindow({
    width: 960,
    height: 600,
    icon: iconPath,
    webPreferences: {
      contextIsolation: true,
      preload: path.join(__dirname, "preload.js"),
      additionalArguments: [`--polygnomic-api-base-url=${apiBaseUrl}`]
    }
  });

  mainWindow.loadURL(url);
};

const startApi = () => {
  return new Promise((resolve, reject) => {
    const apiBinEnv = process.env.API_BIN_PATH;
    const apiBinPath = apiBinEnv || path.resolve(__dirname, "../api/bin/polygnomic-api");
    const useBinary = apiBinEnv || fs.existsSync(apiBinPath);

    const command = useBinary ? apiBinPath : process.env.GO_BIN || "go";
    const args = useBinary ? [] : ["run", "./cmd/server"];
    const cwd = useBinary ? path.dirname(apiBinPath) : path.resolve(__dirname, "../api");

    const env = {
      ...process.env,
      HOST: "127.0.0.1",
      PORT: "0",
      APP_DATA_DIR: app.getPath("userData")
    };

    apiProcess = spawn(command, args, { cwd, env });
    apiProcess.on("error", reject);

    let buffer = "";
    let resolved = false;

    apiProcess.stdout.on("data", data => {
      buffer += data.toString();
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() || "";

      lines.forEach(line => {
        const prefix = "API_LISTENING ";
        if (!line.startsWith(prefix) || resolved) return;
        const addr = line.slice(prefix.length).trim();
        const apiBaseUrl = `http://${addr}/api/v1`;
        resolved = true;
        waitForHealth(apiBaseUrl)
          .then(() => resolve(apiBaseUrl))
          .catch(reject);
      });
    });

    apiProcess.stderr.on("data", data => {
      process.stderr.write(data.toString());
    });

    apiProcess.on("exit", code => {
      if (!resolved) {
        reject(new Error(`API exited early with code ${code}`));
      }
    });
  });
};

const waitForHealth = apiBaseUrl => {
  const healthUrl = `${apiBaseUrl.replace(/\/api\/v1$/, "")}/health`;
  return new Promise((resolve, reject) => {
    const startedAt = Date.now();

    const ping = () => {
      const req = http.get(healthUrl, res => {
        res.resume();
        if (res.statusCode === 200) {
          resolve();
          return;
        }
        retry();
      });

      req.on("error", retry);
    };

    const retry = () => {
      if (Date.now() - startedAt > 10000) {
        reject(new Error("API health check timed out"));
        return;
      }
      setTimeout(ping, 250);
    };

    ping();
  });
};

const startFrontendServer = () => {
  return new Promise((resolve, reject) => {
    const baseDir = __dirname;
    const indexPath = path.join(baseDir, "index.html");

    frontendServer = http.createServer((req, res) => {
      const rawPath = decodeURIComponent(req.url || "/");
      const relPath = rawPath === "/" ? "/index.html" : rawPath;
      const filePath = path.resolve(baseDir, `.${relPath}`);

      if (!filePath.startsWith(baseDir)) {
        res.writeHead(403);
        res.end();
        return;
      }

      fs.readFile(filePath, (err, data) => {
        if (err) {
          res.writeHead(404);
          res.end();
          return;
        }

        res.writeHead(200, { "Content-Type": contentTypeFor(filePath) });
        res.end(data);
      });
    });

    frontendServer.on("error", reject);
    frontendServer.listen(0, "127.0.0.1", () => {
      const { port } = frontendServer.address();
      resolve(`http://127.0.0.1:${port}`);
    });
  });
};

const contentTypeFor = filePath => {
  if (filePath.endsWith(".html")) return "text/html; charset=utf-8";
  if (filePath.endsWith(".css")) return "text/css; charset=utf-8";
  if (filePath.endsWith(".js")) return "text/javascript; charset=utf-8";
  if (filePath.endsWith(".svg")) return "image/svg+xml";
  if (filePath.endsWith(".png")) return "image/png";
  return "application/octet-stream";
};

const cleanup = () => {
  if (frontendServer) {
    frontendServer.close();
    frontendServer = null;
  }
  if (apiProcess) {
    apiProcess.kill();
    apiProcess = null;
  }
};

app.whenReady().then(async () => {
  try {
    const iconPath = resolveIconPath();
    if (iconPath && app.dock?.setIcon) {
      app.dock.setIcon(iconPath);
    }

    const apiBaseUrl = await startApi();
    const devUrl = process.env.WEB_DEV_URL;
    const frontendUrl = devUrl || (await startFrontendServer());

    createWindow(frontendUrl, apiBaseUrl, iconPath);

    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow(frontendUrl, apiBaseUrl, iconPath);
      }
    });
  } catch (err) {
    console.error("Failed to start desktop app:", err);
    cleanup();
    app.quit();
  }
});

app.on("before-quit", cleanup);

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
