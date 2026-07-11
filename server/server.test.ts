import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { createServer as createNetServer } from "node:net";
import {
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rm,
  stat,
  utimes,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

let child: ChildProcessWithoutNullStreams | null = null;
let dataDir = "";
let baseUrl = "";

async function getFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = createNetServer();
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const address = probe.address();
      if (!address || typeof address === "string") {
        probe.close();
        reject(new Error("Unable to reserve a test port."));
        return;
      }
      const port = address.port;
      probe.close((error) => (error ? reject(error) : resolve(port)));
    });
  });
}

async function startServer(reuseDataDir = false) {
  if (!reuseDataDir || !dataDir) {
    dataDir = await mkdtemp(path.join(tmpdir(), "study-plan-server-"));
  }
  const port = await getFreePort();
  baseUrl = `http://127.0.0.1:${port}`;
  child = spawn(process.execPath, ["server/server.mjs"], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      DATA_FILE: path.join(dataDir, "study-plan-data.json"),
      UPLOADS_DIR: path.join(dataDir, "uploads"),
      HOST: "127.0.0.1",
      PORT: String(port),
      MAX_DATA_BODY_MB: "1",
    },
    stdio: "pipe",
  });

  await new Promise<void>((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error("Server start timed out.")), 10_000);
    const finish = (error?: Error) => {
      clearTimeout(timeout);
      child?.stdout.off("data", onData);
      child?.off("exit", onExit);
      error ? reject(error) : resolve();
    };
    const onData = (chunk: Buffer) => {
      if (chunk.toString("utf8").includes("StudyPlan server listening")) finish();
    };
    const onExit = (code: number | null) =>
      finish(new Error(`Server exited before startup (${code ?? "unknown"}).`));
    child?.stdout.on("data", onData);
    child?.once("exit", onExit);
  });
}

async function stopServer() {
  if (child && !child.killed) {
    child.kill();
    await new Promise<void>((resolve) => {
      const timeout = setTimeout(resolve, 2_000);
      child?.once("exit", () => {
        clearTimeout(timeout);
        resolve();
      });
    });
  }
  child = null;
}

async function getData() {
  const response = await fetch(`${baseUrl}/api/data`);
  expect(response.status).toBe(200);
  return response.json() as Promise<Record<string, unknown>>;
}

beforeEach(async () => {
  await startServer();
}, 15_000);

afterEach(async () => {
  await stopServer();
  if (dataDir) await rm(dataDir, { recursive: true, force: true });
}, 10_000);

describe("study-plan server persistence", () => {
  it("serializes concurrent updates, increments revision once, and leaves no temp file", async () => {
    const initial = await getData();
    expect(initial.version).toBe(10);
    expect(initial.revision).toBe(0);

    const responses = await Promise.all(
      Array.from({ length: 2 }, () =>
        fetch(`${baseUrl}/api/data`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(initial),
        }),
      ),
    );
    expect(responses.map((response) => response.status).sort()).toEqual([200, 409]);

    const savedResponse = responses.find((response) => response.status === 200)!;
    const saved = (await savedResponse.json()) as { revision: number };
    expect(saved.revision).toBe(1);

    const conflictResponse = responses.find((response) => response.status === 409)!;
    await expect(conflictResponse.json()).resolves.toMatchObject({
      code: "revision_conflict",
      currentRevision: 1,
    });
    expect((await readdir(dataDir)).some((fileName) => fileName.endsWith(".tmp"))).toBe(false);
  });

  it("rejects an oversized data request and remains available", async () => {
    const initial = await getData();
    const oversized = await fetch(`${baseUrl}/api/data`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...initial, ignoredPadding: "x".repeat(1_100_000) }),
    });

    expect(oversized.status).toBe(413);
    await expect(oversized.json()).resolves.toMatchObject({
      ok: false,
      message: expect.stringContaining("1 MB"),
    });
    await expect(getData()).resolves.toMatchObject({ revision: 0 });
  });

  it("returns 404 for missing registered files without terminating the process", async () => {
    const initial = await getData();
    const assetId = "asset_missing_file_12345678";
    const timestamp = new Date().toISOString();
    const missingAsset = {
      id: assetId,
      originalName: "missing.png",
      mimeType: "image/png",
      size: 100,
      extension: "png",
      originalPath: `uploads/2026-07/${assetId}.png`,
      thumbPath: `uploads/2026-07/${assetId}.thumb.png`,
      createdAt: timestamp,
    };
    const registered = await fetch(`${baseUrl}/api/data`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...initial,
        studyAssets: [missingAsset],
        notes: [
          {
            id: "note_missing_asset",
            title: "缺失图片",
            body: "文件已被外部移除",
            colorIndex: 0,
            bookId: null,
            assetIds: [assetId],
            dueDate: null,
            isDone: false,
            isArchived: false,
            archivedAt: null,
            createdAt: timestamp,
            updatedAt: timestamp,
          },
        ],
      }),
    });
    expect(registered.status).toBe(200);

    const missing = await fetch(
      `${baseUrl}/api/assets/${encodeURIComponent(assetId)}/original`,
    );
    expect(missing.status).toBe(404);
    await expect(missing.json()).resolves.toMatchObject({
      ok: false,
      message: "Asset file not found.",
    });
    await expect(getData()).resolves.toMatchObject({ revision: 1 });
  });

  it("removes unregistered and unreferenced uploads older than 24 hours on startup", async () => {
    const orphanId = "asset_orphan_file_12345678";
    const orphanDir = path.join(dataDir, "uploads", "2026-01");
    const originalPath = path.join(orphanDir, `${orphanId}.png`);
    const thumbPath = path.join(orphanDir, `${orphanId}.thumb.png`);
    await mkdir(orphanDir, { recursive: true });
    await Promise.all([
      writeFile(originalPath, "orphan-original"),
      writeFile(thumbPath, "orphan-thumb"),
    ]);
    const oldTimestamp = new Date(Date.now() - 25 * 60 * 60 * 1000);
    await Promise.all([
      utimes(originalPath, oldTimestamp, oldTimestamp),
      utimes(thumbPath, oldTimestamp, oldTimestamp),
    ]);

    await stopServer();
    await startServer(true);

    for (let attempt = 0; attempt < 40; attempt += 1) {
      const remaining = await Promise.all(
        [originalPath, thumbPath].map(async (filePath) => {
          try {
            await stat(filePath);
            return true;
          } catch {
            return false;
          }
        }),
      );
      if (remaining.every((exists) => !exists)) break;
      await new Promise((resolve) => setTimeout(resolve, 25));
    }

    await expect(stat(originalPath)).rejects.toMatchObject({ code: "ENOENT" });
    await expect(stat(thumbPath)).rejects.toMatchObject({ code: "ENOENT" });
  });

  it("rolls back an unattached upload idempotently", async () => {
    const form = new FormData();
    form.append("file", new Blob(["original"], { type: "image/png" }), "paste.png");
    form.append("thumb", new Blob(["thumb"], { type: "image/jpeg" }), "paste.thumb.jpg");
    const uploaded = await fetch(`${baseUrl}/api/assets`, { method: "POST", body: form });
    expect(uploaded.status).toBe(201);
    const asset = (await uploaded.json()) as { id: string; originalPath: string };

    for (let attempt = 0; attempt < 2; attempt += 1) {
      const removed = await fetch(`${baseUrl}/api/assets/${encodeURIComponent(asset.id)}`, {
        method: "DELETE",
      });
      expect(removed.status).toBe(200);
    }
    await expect(stat(path.join(dataDir, asset.originalPath))).rejects.toMatchObject({
      code: "ENOENT",
    });
  });

  it("keeps more than six references and removes detached files after commit", async () => {
    const uploadedAssets = [];
    for (let index = 0; index < 7; index += 1) {
      const form = new FormData();
      form.append("file", new Blob([`original-${index}`], { type: "image/png" }), `${index}.png`);
      form.append("thumb", new Blob([`thumb-${index}`], { type: "image/jpeg" }), `${index}.jpg`);
      const response = await fetch(`${baseUrl}/api/assets`, { method: "POST", body: form });
      expect(response.status).toBe(201);
      uploadedAssets.push(await response.json());
    }

    const initial = await getData();
    const timestamp = new Date().toISOString();
    const linked = {
      ...initial,
      studyAssets: uploadedAssets,
      notes: [
        {
          id: "note_many_assets",
          title: "图片复习",
          body: "七张图片",
          colorIndex: 0,
          bookId: null,
          assetIds: uploadedAssets.map((asset: { id: string }) => asset.id),
          dueDate: null,
          isDone: false,
          isArchived: false,
          archivedAt: null,
          createdAt: timestamp,
          updatedAt: timestamp,
        },
      ],
    };
    const savedResponse = await fetch(`${baseUrl}/api/data`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(linked),
    });
    expect(savedResponse.status).toBe(200);
    const saved = (await savedResponse.json()) as Record<string, unknown> & {
      revision: number;
      notes: Array<{ assetIds: string[] }>;
    };
    expect(saved.notes[0].assetIds).toHaveLength(7);

    const detached = await fetch(`${baseUrl}/api/data`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...saved, notes: [], studyAssets: [] }),
    });
    expect(detached.status).toBe(200);

    const firstAsset = uploadedAssets[0] as { originalPath: string };
    for (let attempt = 0; attempt < 20; attempt += 1) {
      try {
        await stat(path.join(dataDir, firstAsset.originalPath));
        await new Promise((resolve) => setTimeout(resolve, 25));
      } catch {
        break;
      }
    }
    await expect(stat(path.join(dataDir, firstAsset.originalPath))).rejects.toMatchObject({
      code: "ENOENT",
    });

    const persisted = JSON.parse(
      await readFile(path.join(dataDir, "study-plan-data.json"), "utf8"),
    ) as { revision: number; studyAssets: unknown[] };
    expect(persisted.revision).toBe(2);
    expect(persisted.studyAssets).toEqual([]);
  });
});
