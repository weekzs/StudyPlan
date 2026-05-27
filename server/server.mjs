import { createReadStream } from "node:fs";
import { mkdir, readFile, rename, stat, unlink, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import Busboy from "busboy";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const distDir = path.join(root, "dist");
const host = process.env.HOST ?? "0.0.0.0";
const port = Number(process.env.PORT ?? 8080);
const dataFile = process.env.DATA_FILE ?? "/data/study-plan-data.json";
const dataDir = path.dirname(dataFile);
const uploadsDir = process.env.UPLOADS_DIR ?? path.join(dataDir, "uploads");
const maxBodySize = 1024 * 1024;
const maxAssetSize = 10 * 1024 * 1024;

const mimeTypes = new Map([
  [".css", "text/css; charset=utf-8"],
  [".html", "text/html; charset=utf-8"],
  [".ico", "image/x-icon"],
  [".jpg", "image/jpeg"],
  [".jpeg", "image/jpeg"],
  [".js", "text/javascript; charset=utf-8"],
  [".json", "application/json; charset=utf-8"],
  [".png", "image/png"],
  [".svg", "image/svg+xml"],
  [".txt", "text/plain; charset=utf-8"],
  [".webp", "image/webp"],
]);

const allowedImageTypes = new Map([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
]);

function createDefaultExamCountdown() {
  return {
    title: "2027 考研初试",
    targetDate: "2026-12-19",
    updatedAt: new Date().toISOString(),
  };
}

function createEmptyData() {
  return {
    version: 6,
    books: [],
    entries: [],
    examCountdown: createDefaultExamCountdown(),
    dailyPlans: [],
    recurringPlans: [],
    recurringPlanLogs: [],
    notes: [],
    roundGoals: [],
    studyAssets: [],
    studyRecords: [],
  };
}

function normalizeBook(book) {
  return {
    id: String(book?.id ?? ""),
    title: String(book?.title ?? ""),
    totalPages: Number.isFinite(book?.totalPages) ? Number(book.totalPages) : 0,
    colorIndex: Number.isFinite(book?.colorIndex) ? Number(book.colorIndex) : 0,
    currentRound:
      Number.isFinite(book?.currentRound) && book.currentRound >= 1
        ? Math.floor(book.currentRound)
        : 1,
    category:
      typeof book?.category === "string" && book.category.trim()
        ? book.category.trim()
        : null,
    createdAt: book?.createdAt ?? new Date().toISOString(),
    updatedAt: book?.updatedAt ?? new Date().toISOString(),
  };
}

function normalizeEntry(entry) {
  const mode = entry?.dailyPagesMode === "manual" ? "manual" : "auto";
  const dailyPages = Number.isFinite(entry?.dailyPages) ? Number(entry.dailyPages) : 0;
  const manualDailyPages =
    mode === "manual"
      ? Number.isFinite(entry?.manualDailyPages)
        ? Number(entry.manualDailyPages)
        : dailyPages
      : undefined;

  return {
    id: String(entry?.id ?? ""),
    bookId: String(entry?.bookId ?? ""),
    date: String(entry?.date ?? ""),
    page: Number.isFinite(entry?.page) ? Number(entry.page) : 0,
    dailyPages,
    dailyPagesMode: mode,
    manualDailyPages,
    baselinePage: Number.isFinite(entry?.baselinePage) ? Number(entry.baselinePage) : undefined,
    round:
      Number.isFinite(entry?.round) && entry.round >= 1 ? Math.floor(entry.round) : 1,
    createdAt: entry?.createdAt ?? new Date().toISOString(),
    updatedAt: entry?.updatedAt ?? new Date().toISOString(),
  };
}

function normalizeRecurringPlan(plan) {
  if (!plan?.id || !plan?.title) {
    return null;
  }

  const createdAt = plan.createdAt ?? new Date().toISOString();

  return {
    id: String(plan.id),
    title: String(plan.title),
    bookId: plan.bookId ? String(plan.bookId) : null,
    isActive: plan.isActive ?? true,
    startDate: plan.startDate ?? String(createdAt).slice(0, 10),
    endedAt: plan.endedAt ? String(plan.endedAt) : null,
    createdAt,
    updatedAt: plan.updatedAt ?? createdAt,
  };
}

function normalizeRecurringPlanLog(log) {
  if (!log?.id || !log?.recurringPlanId || !log?.date) {
    return null;
  }

  const createdAt = log.createdAt ?? new Date().toISOString();

  return {
    id: String(log.id),
    recurringPlanId: String(log.recurringPlanId),
    date: String(log.date),
    isDone: Boolean(log.isDone),
    createdAt,
    updatedAt: log.updatedAt ?? createdAt,
  };
}

function normalizeStudyNote(note) {
  if (!note?.id || (!note?.title && !note?.body)) {
    return null;
  }

  const createdAt = note.createdAt ?? new Date().toISOString();

  return {
    id: String(note.id),
    title: String(note.title ?? "复习便签"),
    body: String(note.body ?? ""),
    colorIndex: Number.isFinite(note.colorIndex) ? Number(note.colorIndex) : 0,
    dueDate: typeof note.dueDate === "string" && note.dueDate ? note.dueDate : null,
    isDone: Boolean(note.isDone),
    isArchived: Boolean(note.isArchived),
    archivedAt: typeof note.archivedAt === "string" && note.archivedAt ? note.archivedAt : null,
    createdAt,
    updatedAt: note.updatedAt ?? createdAt,
  };
}

function normalizeRoundGoal(goal) {
  if (!goal?.id || !goal?.bookId || !goal?.deadline) {
    return null;
  }

  const createdAt = goal.createdAt ?? new Date().toISOString();

  return {
    id: String(goal.id),
    bookId: String(goal.bookId),
    round:
      Number.isFinite(goal.round) && goal.round >= 1 ? Math.floor(goal.round) : 1,
    deadline: String(goal.deadline),
    createdAt,
    updatedAt: goal.updatedAt ?? createdAt,
  };
}

function normalizeStudyAsset(asset) {
  if (!asset?.id || !asset?.originalPath || !asset?.thumbPath) {
    return null;
  }

  const mimeType = typeof asset.mimeType === "string" ? asset.mimeType : "image/jpeg";
  const extension =
    asset.extension === "png" || asset.extension === "webp" || asset.extension === "jpg"
      ? asset.extension
      : mimeType === "image/png"
        ? "png"
        : mimeType === "image/webp"
          ? "webp"
          : "jpg";

  return {
    id: String(asset.id),
    originalName: String(asset.originalName ?? "study-record-image"),
    mimeType,
    size: Number.isFinite(asset.size) ? Number(asset.size) : 0,
    extension,
    originalPath: String(asset.originalPath),
    thumbPath: String(asset.thumbPath),
    createdAt: asset.createdAt ?? new Date().toISOString(),
  };
}

function normalizeStudyRecord(record) {
  if (!record?.id || !record?.date) {
    return null;
  }

  const createdAt = record.createdAt ?? new Date().toISOString();

  return {
    id: String(record.id),
    date: String(record.date),
    title: String(record.title ?? "学习记录"),
    note: String(record.note ?? ""),
    bookId: record.bookId ? String(record.bookId) : null,
    dailyPlanId: record.dailyPlanId ? String(record.dailyPlanId) : null,
    recurringPlanId: record.recurringPlanId ? String(record.recurringPlanId) : null,
    assetIds: Array.isArray(record.assetIds) ? record.assetIds.map(String).slice(0, 6) : [],
    createdAt,
    updatedAt: record.updatedAt ?? createdAt,
  };
}

function normalizeData(rawData) {
  if (!rawData || !Array.isArray(rawData.books) || !Array.isArray(rawData.entries)) {
    return null;
  }

  const books = rawData.books.map(normalizeBook);
  const entries = rawData.entries.map(normalizeEntry);

  // v4 -> v5 迁移：让 currentRound 至少等于 entries 里出现的最大 round
  const roundByBook = new Map();
  for (const entry of entries) {
    const prev = roundByBook.get(entry.bookId) ?? 1;
    if (entry.round > prev) roundByBook.set(entry.bookId, entry.round);
  }
  const migratedBooks = books.map((book) => {
    const maxRound = roundByBook.get(book.id) ?? 1;
    return book.currentRound < maxRound ? { ...book, currentRound: maxRound } : book;
  });

  return {
    version: 6,
    books: migratedBooks,
    entries,
    examCountdown: rawData.examCountdown ?? createDefaultExamCountdown(),
    dailyPlans: Array.isArray(rawData.dailyPlans) ? rawData.dailyPlans : [],
    recurringPlans: Array.isArray(rawData.recurringPlans)
      ? rawData.recurringPlans.map(normalizeRecurringPlan).filter(Boolean)
      : [],
    recurringPlanLogs: Array.isArray(rawData.recurringPlanLogs)
      ? rawData.recurringPlanLogs.map(normalizeRecurringPlanLog).filter(Boolean)
      : [],
    notes: Array.isArray(rawData.notes)
      ? rawData.notes.map(normalizeStudyNote).filter(Boolean)
      : [],
    roundGoals: Array.isArray(rawData.roundGoals)
      ? rawData.roundGoals.map(normalizeRoundGoal).filter(Boolean)
      : [],
    studyAssets: Array.isArray(rawData.studyAssets)
      ? rawData.studyAssets.map(normalizeStudyAsset).filter(Boolean)
      : [],
    studyRecords: Array.isArray(rawData.studyRecords)
      ? rawData.studyRecords.map(normalizeStudyRecord).filter(Boolean)
      : [],
  };
}

async function readData() {
  try {
    const raw = await readFile(dataFile, "utf8");
    return normalizeData(JSON.parse(raw)) ?? createEmptyData();
  } catch (error) {
    if (error?.code === "ENOENT") {
      return createEmptyData();
    }
    throw error;
  }
}

async function writeData(data) {
  const normalized = normalizeData(data);
  if (!normalized) {
    const error = new Error("Invalid data shape.");
    error.statusCode = 400;
    throw error;
  }

  await mkdir(path.dirname(dataFile), { recursive: true });
  const tmpFile = `${dataFile}.${process.pid}.tmp`;
  await writeFile(tmpFile, `${JSON.stringify(normalized, null, 2)}\n`, "utf8");
  await rename(tmpFile, dataFile);
}

function sendJson(response, statusCode, body) {
  response.writeHead(statusCode, {
    "Cache-Control": "no-store",
    "Content-Type": "application/json; charset=utf-8",
  });
  response.end(JSON.stringify(body));
}

function readRequestBody(request) {
  return new Promise((resolve, reject) => {
    let body = "";

    request.setEncoding("utf8");
    request.on("data", (chunk) => {
      body += chunk;
      if (body.length > maxBodySize) {
        reject(Object.assign(new Error("Request body too large."), { statusCode: 413 }));
        request.destroy();
      }
    });
    request.on("end", () => resolve(body));
    request.on("error", reject);
  });
}

async function handleDataApi(request, response) {
  if (request.method === "GET") {
    sendJson(response, 200, await readData());
    return;
  }

  if (request.method === "PUT") {
    const body = await readRequestBody(request);
    await writeData(JSON.parse(body));
    sendJson(response, 200, { ok: true });
    return;
  }

  response.writeHead(405, { Allow: "GET, PUT" });
  response.end();
}

function createHttpError(statusCode, message) {
  return Object.assign(new Error(message), { statusCode });
}

function safeAssetPath(relativePath) {
  const resolvedPath = path.resolve(dataDir, relativePath);
  const resolvedUploadsDir = path.resolve(uploadsDir);

  if (
    resolvedPath !== resolvedUploadsDir &&
    !resolvedPath.startsWith(`${resolvedUploadsDir}${path.sep}`)
  ) {
    throw createHttpError(403, "Invalid asset path.");
  }

  return resolvedPath;
}

function relativeAssetPath(filePath) {
  return path.relative(dataDir, filePath).replaceAll(path.sep, "/");
}

function sanitizeFileName(fileName) {
  return path.basename(fileName || "image").replace(/[^\w.\-\u4e00-\u9fa5]/g, "_");
}

function readMultipartAsset(request) {
  return new Promise((resolve, reject) => {
    const contentType = request.headers["content-type"] ?? "";
    if (!contentType.includes("multipart/form-data")) {
      reject(createHttpError(415, "Asset upload must use multipart/form-data."));
      return;
    }

    const busboy = Busboy({
      headers: request.headers,
      limits: {
        files: 2,
        fileSize: maxAssetSize,
      },
    });
    const files = new Map();
    let pendingError = null;

    busboy.on("file", (fieldName, file, info) => {
      if (fieldName !== "file" && fieldName !== "thumb") {
        file.resume();
        return;
      }

      const extension = allowedImageTypes.get(info.mimeType);
      if (!extension) {
        pendingError = createHttpError(415, "Only jpg, png and webp images are supported.");
        file.resume();
        return;
      }

      const chunks = [];
      let size = 0;

      file.on("data", (chunk) => {
        size += chunk.length;
        chunks.push(chunk);
      });
      file.on("limit", () => {
        pendingError = createHttpError(413, "Single image must be 10 MB or smaller.");
        file.resume();
      });
      file.on("end", () => {
        if (!pendingError) {
          files.set(fieldName, {
            buffer: Buffer.concat(chunks),
            extension,
            fileName: sanitizeFileName(info.filename),
            mimeType: info.mimeType,
            size,
          });
        }
      });
    });

    busboy.on("error", reject);
    busboy.on("finish", () => {
      if (pendingError) {
        reject(pendingError);
        return;
      }

      const original = files.get("file");
      if (!original) {
        reject(createHttpError(400, "Missing image file."));
        return;
      }

      resolve({ original, thumb: files.get("thumb") ?? original });
    });

    request.pipe(busboy);
  });
}

async function handleAssetUpload(request, response) {
  const { original, thumb } = await readMultipartAsset(request);
  const createdAt = new Date().toISOString();
  const monthFolder = createdAt.slice(0, 7);
  const assetId = `asset_${randomUUID()}`;
  const targetDir = path.join(uploadsDir, monthFolder);
  const originalPath = path.join(targetDir, `${assetId}.${original.extension}`);
  const thumbPath = path.join(targetDir, `${assetId}.thumb.${thumb.extension}`);

  await mkdir(targetDir, { recursive: true });
  await writeFile(originalPath, original.buffer);
  await writeFile(thumbPath, thumb.buffer);

  sendJson(response, 201, {
    id: assetId,
    originalName: original.fileName,
    mimeType: original.mimeType,
    size: original.size,
    extension: original.extension,
    originalPath: relativeAssetPath(originalPath),
    thumbPath: relativeAssetPath(thumbPath),
    createdAt,
  });
}

async function sendAssetFile(response, asset, variant) {
  const relativePath = variant === "thumb" ? asset.thumbPath : asset.originalPath;
  const filePath = safeAssetPath(relativePath);
  const extension = path.extname(filePath);

  response.writeHead(200, {
    "Cache-Control": "public, max-age=604800",
    "Content-Type": mimeTypes.get(extension) ?? asset.mimeType ?? "application/octet-stream",
  });
  createReadStream(filePath).pipe(response);
}

async function handleAssetApi(request, response, pathname) {
  if (request.method === "POST" && pathname === "/api/assets") {
    await handleAssetUpload(request, response);
    return;
  }

  const match = pathname.match(/^\/api\/assets\/([^/]+)(?:\/(thumb|original))?$/);
  if (!match) {
    sendJson(response, 404, { ok: false, message: "Asset route not found." });
    return;
  }

  const [, assetId, variant] = match;
  const data = await readData();
  const asset = data.studyAssets.find((item) => item.id === assetId);

  if (!asset) {
    sendJson(response, 404, { ok: false, message: "Asset not found." });
    return;
  }

  if (request.method === "GET" && (variant === "thumb" || variant === "original")) {
    await sendAssetFile(response, asset, variant);
    return;
  }

  if (request.method === "DELETE" && !variant) {
    await Promise.allSettled([
      unlink(safeAssetPath(asset.originalPath)),
      unlink(safeAssetPath(asset.thumbPath)),
    ]);
    sendJson(response, 200, { ok: true });
    return;
  }

  response.writeHead(405, { Allow: "GET, POST, DELETE" });
  response.end();
}

async function sendStaticFile(response, filePath) {
  const extension = path.extname(filePath);
  response.writeHead(200, {
    "Cache-Control": extension === ".html" ? "no-store" : "public, max-age=604800",
    "Content-Type": mimeTypes.get(extension) ?? "application/octet-stream",
  });
  createReadStream(filePath).pipe(response);
}

async function handleStatic(request, response) {
  const rawPath = decodeURIComponent(new URL(request.url ?? "/", `http://${host}`).pathname);
  const requestedPath = rawPath === "/" ? "/index.html" : rawPath;
  const filePath = path.normalize(path.join(distDir, requestedPath));

  if (!filePath.startsWith(distDir)) {
    response.writeHead(403);
    response.end();
    return;
  }

  try {
    const fileStat = await stat(filePath);
    if (fileStat.isFile()) {
      await sendStaticFile(response, filePath);
      return;
    }
  } catch {
    // Fall through to SPA fallback.
  }

  await sendStaticFile(response, path.join(distDir, "index.html"));
}

const server = createServer(async (request, response) => {
  try {
    const pathname = new URL(request.url ?? "/", `http://${host}`).pathname;

    if (pathname === "/api/data") {
      await handleDataApi(request, response);
      return;
    }

    if (pathname === "/api/assets" || pathname.startsWith("/api/assets/")) {
      await handleAssetApi(request, response, pathname);
      return;
    }

    await handleStatic(request, response);
  } catch (error) {
    const statusCode = error?.statusCode ?? 500;
    sendJson(response, statusCode, {
      ok: false,
      message: statusCode === 500 ? "Internal server error." : error.message,
    });
  }
});

server.listen(port, host, () => {
  console.log(`StudyPlan server listening on http://${host}:${port}`);
  console.log(`Data file: ${dataFile}`);
});
