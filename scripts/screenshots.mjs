// Full-page screenshots of every screen state into docs/screens/<screen>-<state>-<width>.png.
//
//   npm run screens                                   build + start on a free port, shoot, stop
//   SCREENS_URL=http://localhost:3000 npm run screens use an already running app (nothing started or stopped)
//
// Exit code 1 if a page has horizontal scroll or its last block ends under the tab bar.
import { spawn, spawnSync } from "node:child_process";
import { mkdir } from "node:fs/promises";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT_DIR = path.join(ROOT, "docs", "screens");
const NPM = process.platform === "win32" ? "npm.cmd" : "npm";
const VIEWPORT_HEIGHT = 900;

const STATES = ["success", "loading", "empty", "error"];
const SHOTS = [
  ...STATES.flatMap((state) => [375, 768, 1440].map((width) => ({ screen: "today", state, width }))),
  ...STATES.map((state) => ({ screen: "courses", state, width: 375 })),
  ...[768, 1440].map((width) => ({ screen: "courses", state: "success", width })),
];

function freePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

async function waitForServer(url, child, timeoutMs = 120_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`Server exited early with code ${child.exitCode}`);
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`Server did not answer at ${url} within ${timeoutMs / 1000}s`);
}

/** Starts `npm start` in its own process group so the whole tree can be stopped. */
async function startServer() {
  console.log("> npm run build");
  const build = spawnSync(NPM, ["run", "build"], { cwd: ROOT, stdio: "inherit", shell: process.platform === "win32" });
  if (build.status !== 0) throw new Error("npm run build failed");

  const port = await freePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  console.log(`> npm start on ${baseUrl}`);
  const child = spawn(NPM, ["start", "--", "-p", String(port), "-H", "127.0.0.1"], {
    cwd: ROOT,
    stdio: ["ignore", "inherit", "inherit"],
    detached: process.platform !== "win32",
    shell: process.platform === "win32",
  });

  const stop = () => {
    if (child.exitCode !== null || child.killed) return;
    try {
      if (process.platform === "win32") spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"]);
      else process.kill(-child.pid, "SIGTERM");
    } catch {
      // already gone
    }
  };
  await waitForServer(`${baseUrl}/today`, child).catch((err) => {
    stop();
    throw err;
  });
  return { baseUrl, stop };
}

async function shoot(baseUrl) {
  await mkdir(OUT_DIR, { recursive: true });
  const browser = await chromium.launch();
  const problems = [];
  try {
    for (const { screen, state, width } of SHOTS) {
      const context = await browser.newContext({ viewport: { width, height: VIEWPORT_HEIGHT }, reducedMotion: "reduce" });
      const page = await context.newPage();
      await page.goto(`${baseUrl}/${screen}?state=${state}`, { waitUntil: "networkidle" });
      await page.evaluate(() => document.fonts.ready);

      // Stretch the window to the full page height: the fixed tab bar then sits at the very bottom,
      // as after scrolling to the end, instead of floating over content in a full-page capture.
      const height = await page.evaluate(() => document.documentElement.scrollHeight);
      await page.setViewportSize({ width, height: Math.max(VIEWPORT_HEIGHT, height) });

      const check = await page.evaluate(() => {
        const doc = document.documentElement;
        const nav = document.querySelector("nav")?.getBoundingClientRect();
        const blocks = [...document.querySelectorAll("main > *:not([aria-hidden='true'])")];
        const lastBottom = Math.max(0, ...blocks.map((el) => el.getBoundingClientRect().bottom));
        return { scrollWidth: doc.scrollWidth, clientWidth: doc.clientWidth, lastBottom, navTop: nav?.top ?? Infinity };
      });

      const name = `${screen}-${state}-${width}.png`;
      await page.screenshot({ path: path.join(OUT_DIR, name), fullPage: true });

      const issues = [];
      if (check.scrollWidth > check.clientWidth) issues.push(`horizontal scroll ${check.scrollWidth} > ${check.clientWidth}`);
      if (check.lastBottom > check.navTop) issues.push(`content ends at ${check.lastBottom}, tab bar starts at ${check.navTop}`);
      console.log(`${issues.length ? "!!" : "ok"} ${name}${issues.length ? " — " + issues.join("; ") : ""}`);
      if (issues.length) problems.push(`${name}: ${issues.join("; ")}`);
      await context.close();
    }
  } finally {
    await browser.close();
  }
  return problems;
}

const external = process.env.SCREENS_URL?.replace(/\/$/, "");
let server = null;
const cleanup = () => server?.stop();
for (const sig of ["SIGINT", "SIGTERM"]) {
  process.on(sig, () => {
    cleanup();
    process.exit(130);
  });
}

try {
  server = external ? null : await startServer();
  const baseUrl = external ?? server.baseUrl;
  const problems = await shoot(baseUrl);
  console.log(`\n${SHOTS.length} screenshots in ${path.relative(ROOT, OUT_DIR)}/`);
  if (problems.length) {
    console.error(`Layout problems (${problems.length}):\n- ${problems.join("\n- ")}`);
    process.exitCode = 1;
  }
} catch (err) {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
} finally {
  cleanup();
}
