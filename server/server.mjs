import { createReadStream } from "node:fs";
import { mkdir, readFile, readdir, rename, stat, unlink, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { pipeline } from "node:stream/promises";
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
const configuredMaxDataBodyMb = Number(process.env.MAX_DATA_BODY_MB ?? 16);
const maxDataBodyMb =
  Number.isFinite(configuredMaxDataBodyMb) && configuredMaxDataBodyMb > 0
    ? configuredMaxDataBodyMb
    : 16;
const maxBodySize = maxDataBodyMb * 1024 * 1024;
const maxAssetSize = 10 * 1024 * 1024;
const orphanGraceMs = 24 * 60 * 60 * 1000;
let dataMutationQueue = Promise.resolve();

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
    version: 10,
    revision: 0,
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
    predictionPaused: Boolean(book?.predictionPaused),
    timelineHidden: Boolean(book?.timelineHidden),
    createdAt: book?.createdAt ?? new Date().toISOString(),
    updatedAt: book?.updatedAt ?? new Date().toISOString(),
  };
}

function normalizeDailyPlan(plan) {
  if (!plan?.id || !plan?.date || !plan?.title) {
    return null;
  }

  const createdAt = plan.createdAt ?? new Date().toISOString();

  return {
    id: String(plan.id),
    date: String(plan.date),
    title: String(plan.title),
    bookId: plan.bookId ? String(plan.bookId) : null,
    isDone: Boolean(plan.isDone),
    isImportant: Boolean(plan.isImportant),
    createdAt,
    updatedAt: plan.updatedAt ?? createdAt,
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
    isImportant: Boolean(plan.isImportant),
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
    bookId: note.bookId ? String(note.bookId) : null,
    assetIds: Array.isArray(note.assetIds)
      ? Array.from(new Set(note.assetIds.map(String)))
      : [],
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
    assetIds: Array.isArray(record.assetIds)
      ? Array.from(new Set(record.assetIds.map(String)))
      : [],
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
    version: 10,
    revision:
      Number.isSafeInteger(rawData.revision) && rawData.revision >= 0
        ? Number(rawData.revision)
        : 0,
    books: migratedBooks,
    entries,
    examCountdown: rawData.examCountdown ?? createDefaultExamCountdown(),
    dailyPlans: Array.isArray(rawData.dailyPlans)
      ? rawData.dailyPlans.map(normalizeDailyPlan).filter(Boolean)
      : [],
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
  const tmpFile = `${dataFile}.${process.pid}.${randomUUID()}.tmp`;
  try {
    await writeFile(tmpFile, `${JSON.stringify(normalized, null, 2)}\n`, "utf8");
    await rename(tmpFile, dataFile);
  } catch (error) {
    await unlink(tmpFile).catch(() => undefined);
    throw error;
  }
  return normalized;
}

function withDataMutation(task) {
  const pending = dataMutationQueue.then(task, task);
  dataMutationQueue = pending.catch(() => undefined);
  return pending;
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
    let byteLength = 0;
    let settled = false;

    request.setEncoding("utf8");
    request.on("data", (chunk) => {
      if (settled) return;
      byteLength += Buffer.byteLength(chunk, "utf8");
      if (byteLength > maxBodySize) {
        settled = true;
        reject(createHttpError(413, `Request body exceeds ${maxDataBodyMb} MB.`));
        request.resume();
        return;
      }
      body += chunk;
    });
    request.on("end", () => {
      if (!settled) {
        settled = true;
        resolve(body);
      }
    });
    request.on("error", (error) => {
      if (!settled) {
        settled = true;
        reject(error);
      }
    });
  });
}

async function handleDataApi(request, response) {
  if (request.method === "GET") {
    sendJson(response, 200, await readData());
    return;
  }

  if (request.method === "PUT") {
    const body = await readRequestBody(request);
    let parsed;
    try {
      parsed = JSON.parse(body);
    } catch {
      throw createHttpError(400, "Request body must be valid JSON.");
    }

    const submitted = normalizeData(parsed);
    if (!submitted) {
      throw createHttpError(400, "Invalid data shape.");
    }

    await withDataMutation(async () => {
      const current = await readData();
      if (submitted.revision !== current.revision) {
        sendJson(response, 409, {
          ok: false,
          code: "revision_conflict",
          currentRevision: current.revision,
          message: "Data has changed since it was loaded.",
        });
        return;
      }

      const reconciled = reconcileAssetMetadata(current, submitted);
      const nextData = {
        ...reconciled,
        version: 10,
        revision: current.revision + 1,
      };
      const removedAssets = getRemovedAssets(current, nextData);
      const saved = await writeData(nextData);
      sendJson(response, 200, saved);
      await Promise.allSettled(removedAssets.map(removeAssetFiles));
    });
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

function getReferencedAssetIds(data) {
  return new Set([
    ...(Array.isArray(data.notes) ? data.notes.flatMap((note) => note.assetIds ?? []) : []),
    ...(Array.isArray(data.studyRecords)
      ? data.studyRecords.flatMap((record) => record.assetIds ?? [])
      : []),
  ]);
}

function reconcileAssetMetadata(current, submitted) {
  const referencedIds = getReferencedAssetIds(submitted);
  const currentAssets = new Map(current.studyAssets.map((asset) => [asset.id, asset]));
  const nextAssets = new Map(submitted.studyAssets.map((asset) => [asset.id, asset]));

  for (const assetId of referencedIds) {
    if (!nextAssets.has(assetId) && currentAssets.has(assetId)) {
      nextAssets.set(assetId, currentAssets.get(assetId));
    }
  }

  return { ...submitted, studyAssets: Array.from(nextAssets.values()) };
}

function getRemovedAssets(current, nextData) {
  const nextAssetIds = new Set(nextData.studyAssets.map((asset) => asset.id));
  const referencedIds = getReferencedAssetIds(nextData);
  return current.studyAssets.filter(
    (asset) => !nextAssetIds.has(asset.id) && !referencedIds.has(asset.id),
  );
}

async function unlinkIfPresent(filePath) {
  try {
    await unlink(filePath);
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
  }
}

async function removeAssetFiles(asset) {
  const paths = new Set([
    safeAssetPath(asset.originalPath),
    safeAssetPath(asset.thumbPath),
  ]);
  await Promise.all(Array.from(paths, unlinkIfPresent));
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
  try {
    await Promise.all([
      writeFile(originalPath, original.buffer),
      writeFile(thumbPath, thumb.buffer),
    ]);
  } catch (error) {
    await Promise.allSettled([
      unlinkIfPresent(originalPath),
      unlinkIfPresent(thumbPath),
    ]);
    throw error;
  }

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

  let fileStat;
  try {
    fileStat = await stat(filePath);
  } catch (error) {
    if (error?.code === "ENOENT") throw createHttpError(404, "Asset file not found.");
    throw error;
  }
  if (!fileStat.isFile()) throw createHttpError(404, "Asset file not found.");

  response.writeHead(200, {
    "Cache-Control": "public, max-age=604800",
    "Content-Type": mimeTypes.get(extension) ?? asset.mimeType ?? "application/octet-stream",
  });
  await pipeline(createReadStream(filePath), response);
}

function isValidAssetId(assetId) {
  return /^asset_[A-Za-z0-9_-]{8,100}$/.test(assetId);
}

async function listUploadFiles(directory = uploadsDir) {
  let entries;
  try {
    entries = await readdir(directory, { withFileTypes: true });
  } catch (error) {
    if (error?.code === "ENOENT") return [];
    throw error;
  }

  const nested = await Promise.all(
    entries.map(async (entry) => {
      const entryPath = path.join(directory, entry.name);
      if (entry.isDirectory()) return listUploadFiles(entryPath);
      return entry.isFile() ? [entryPath] : [];
    }),
  );
  return nested.flat();
}

async function findPendingAssetFiles(assetId) {
  if (!isValidAssetId(assetId)) throw createHttpError(400, "Invalid asset id.");
  const matcher = new RegExp(
    `^${assetId.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?:\\.thumb)?\\.(?:jpg|png|webp)$`,
    "i",
  );
  return (await listUploadFiles()).filter((filePath) => matcher.test(path.basename(filePath)));
}

async function rollbackPendingAsset(assetId) {
  return withDataMutation(async () => {
    const data = await readData();
    const referencedIds = getReferencedAssetIds(data);
    if (
      referencedIds.has(assetId) ||
      data.studyAssets.some((asset) => asset.id === assetId)
    ) {
      throw createHttpError(409, "Registered assets must be removed through a data update.");
    }
    const files = await findPendingAssetFiles(assetId);
    await Promise.all(files.map(unlinkIfPresent));
  });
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

  const [, encodedAssetId, variant] = match;
  const assetId = decodeURIComponent(encodedAssetId);

  if (request.method === "DELETE" && !variant) {
    await rollbackPendingAsset(assetId);
    sendJson(response, 200, { ok: true });
    return;
  }

  if (request.method === "GET" && (variant === "thumb" || variant === "original")) {
    const data = await readData();
    const asset = data.studyAssets.find((item) => item.id === assetId);
    if (!asset) {
      sendJson(response, 404, { ok: false, message: "Asset not found." });
      return;
    }
    await sendAssetFile(response, asset, variant);
    return;
  }

  response.writeHead(405, { Allow: "GET, POST, DELETE" });
  response.end();
}

async function sendStaticFile(response, filePath) {
  const extension = path.extname(filePath);
  const fileStat = await stat(filePath);
  if (!fileStat.isFile()) throw createHttpError(404, "Static file not found.");
  response.writeHead(200, {
    "Cache-Control": extension === ".html" ? "no-store" : "public, max-age=604800",
    "Content-Type": mimeTypes.get(extension) ?? "application/octet-stream",
  });
  await pipeline(createReadStream(filePath), response);
}

function getAssetIdFromFileName(fileName) {
  const match = fileName.match(/^(asset_[A-Za-z0-9_-]{8,100})(?:\.thumb)?\.(?:jpg|png|webp)$/i);
  return match?.[1] ?? null;
}

async function cleanupOrphanAssets() {
  const data = await readData();
  const referencedIds = getReferencedAssetIds(data);
  const registeredPaths = new Set(
    data.studyAssets.flatMap((asset) => [
      safeAssetPath(asset.originalPath),
      safeAssetPath(asset.thumbPath),
    ]),
  );
  const cutoff = Date.now() - orphanGraceMs;
  const files = await listUploadFiles();

  for (const filePath of files) {
    if (registeredPaths.has(path.resolve(filePath))) continue;
    const assetId = getAssetIdFromFileName(path.basename(filePath));
    if (!assetId || referencedIds.has(assetId)) continue;
    try {
      const fileStat = await stat(filePath);
      if (fileStat.mtimeMs < cutoff) await unlinkIfPresent(filePath);
    } catch (error) {
      if (error?.code !== "ENOENT") console.error("Failed to inspect orphan asset:", error);
    }
  }
}

async function handleStatic(request, response) {
  const rawPath = decodeURIComponent(new URL(request.url ?? "/", `http://${host}`).pathname);
  const requestedPath = rawPath === "/" ? "/index.html" : rawPath;
  const resolvedDistDir = path.resolve(distDir);
  const filePath = path.resolve(resolvedDistDir, `.${requestedPath}`);

  if (
    filePath !== resolvedDistDir &&
    !filePath.startsWith(`${resolvedDistDir}${path.sep}`)
  ) {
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
    if (response.headersSent) {
      response.destroy();
      return;
    }
    const statusCode = error?.statusCode ?? (error?.code === "ENOENT" ? 404 : 500);
    if (statusCode === 500) console.error("Unhandled request error:", error);
    sendJson(response, statusCode, {
      ok: false,
      message: statusCode === 500 ? "Internal server error." : error.message,
    });
  }
});

server.listen(port, host, () => {
  console.log(`StudyPlan server listening on http://${host}:${port}`);
  console.log(`Data file: ${dataFile}`);
  void cleanupOrphanAssets().catch((error) => {
    console.error("Failed to clean orphan assets:", error);
  });
});
