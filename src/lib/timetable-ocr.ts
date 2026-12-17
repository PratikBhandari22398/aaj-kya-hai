// Turns a timetable photo into lecture drafts:
// 1) Optional Gemini AI Vision (when the user saves a Gemini API key on their device)
// 2) On-device preprocessing + local Tesseract.js OCR with 2D bounding-box grid parsing
import {
  detectFirstGridColumnLeft,
  parseTimetableText,
  parseTimetableWords,
  type LectureDraft,
  type OcrWord,
} from "@/lib/timetable-parser";
import type { LectureDay } from "@/data/lectures";

const GEMINI_KEY_STORAGE = "aaj-kya-hai.gemini-key";
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export function readGeminiApiKey(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(GEMINI_KEY_STORAGE) ?? "";
  } catch {
    return "";
  }
}

export function saveGeminiApiKey(key: string): void {
  if (typeof window === "undefined") return;
  try {
    const clean = key.trim();
    if (clean) window.localStorage.setItem(GEMINI_KEY_STORAGE, clean);
    else window.localStorage.removeItem(GEMINI_KEY_STORAGE);
  } catch {
    // Ignore storage quota / blocked storage
  }
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not decode the selected image."));
    };
    img.src = url;
  });
}

async function preprocessForOcr(file: File): Promise<HTMLCanvasElement> {
  const img = await loadImageElement(file);
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  if (!srcW || !srcH) throw new Error("Image has zero dimensions.");

  const maxSide = Math.max(srcW, srcH);
  let scale = 1;
  if (maxSide < 1600) scale = Math.min(2.5, 1800 / maxSide);
  else if (maxSide > 2600) scale = 2400 / maxSide;

  const drawW = Math.round(srcW * scale);
  const drawH = Math.round(srcH * scale);
  const pad = 24;

  const canvas = document.createElement("canvas");
  canvas.width = drawW + pad * 2;
  canvas.height = drawH + pad * 2;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, pad, pad, drawW, drawH);

  // Convert to high-contrast grayscale so colored timetable cells stay readable.
  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = imgData.data;
  const contrast = 1.3;
  for (let i = 0; i < d.length; i += 4) {
    const lum = 0.299 * d[i]! + 0.587 * d[i + 1]! + 0.114 * d[i + 2]!;
    const boosted = Math.max(0, Math.min(255, (lum - 128) * contrast + 128));
    d[i] = boosted;
    d[i + 1] = boosted;
    d[i + 2] = boosted;
  }
  ctx.putImageData(imgData, 0, 0);
  return canvas;
}

async function fileToResizedJpegBase64(file: File): Promise<string> {
  const img = await loadImageElement(file);
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  const maxSide = Math.max(srcW, srcH);
  const scale = maxSide > 2000 ? 2000 / maxSide : 1;
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(srcW * scale));
  canvas.height = Math.max(1, Math.round(srcH * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable.");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const dataUrl = canvas.toDataURL("image/jpeg", 0.9);
  return dataUrl.split(",")[1] ?? "";
}

async function readWithGeminiVision(
  file: File,
  apiKey: string,
  onProgress?: (fraction: number) => void,
): Promise<LectureDraft[]> {
  onProgress?.(0.2);
  const base64 = await fileToResizedJpegBase64(file);
  onProgress?.(0.45);

  const prompt = [
    "Extract every lecture from this college timetable image as JSON.",
    "Return ONLY a JSON object with shape:",
    '{ "lectures": [{ "subject": string, "teacher": string, "room": string, "day": number, "startTime": "HH:mm", "endTime": "HH:mm" }] }',
    "Rules:",
    "- day is 0 for Sunday, 1 for Monday, 2 for Tuesday, 3 for Wednesday, 4 for Thursday, 5 for Friday, 6 for Saturday.",
    "- Use 24-hour HH:mm format for startTime and endTime (college afternoon classes 1-6 are 13:00-18:00).",
    "- Skip breaks, lunch, recess, holidays, or empty slots.",
    "- Keep subject names clean and full; put instructor in teacher and room/lab in room (empty string if absent).",
  ].join("\n");

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            { text: prompt },
            { inline_data: { mime_type: "image/jpeg", data: base64 } },
          ],
        },
      ],
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.1,
      },
    }),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`AI Vision request failed (${response.status}). ${detail.slice(0, 140)}`);
  }

  onProgress?.(0.9);
  const json = (await response.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text ?? "{}";
  const parsed = JSON.parse(rawText) as { lectures?: Array<Record<string, unknown>> };
  const items = Array.isArray(parsed.lectures) ? parsed.lectures : [];
  onProgress?.(1);

  return items
    .map((item): LectureDraft | null => {
      const subject = typeof item["subject"] === "string" ? item["subject"].trim() : "";
      const teacher = typeof item["teacher"] === "string" ? item["teacher"].trim() : "";
      const room = typeof item["room"] === "string" ? item["room"].trim() : "";
      const rawDay = Number(item["day"]);
      const day = (Number.isInteger(rawDay) && rawDay >= 0 && rawDay <= 6 ? rawDay : 1) as LectureDay;
      const startTime = typeof item["startTime"] === "string" ? item["startTime"].trim() : "";
      const endTime = typeof item["endTime"] === "string" ? item["endTime"].trim() : "";
      if (!subject) return null;
      return {
        subject: subject.slice(0, 60),
        teacher: teacher.slice(0, 60),
        room: room.slice(0, 30),
        day,
        startTime: TIME_RE.test(startTime) ? startTime : "",
        endTime: TIME_RE.test(endTime) ? endTime : "",
      };
    })
    .filter((d): d is LectureDraft => d !== null);
}

function collectWords(
  blocks: Array<{
    paragraphs?: Array<{
      lines?: Array<{
        words?: Array<{ text?: string; bbox?: { x0: number; y0: number; x1: number; y1: number } }>;
      }>;
    }>;
  }> | null,
): OcrWord[] {
  const words: OcrWord[] = [];
  for (const block of blocks ?? []) {
    for (const para of block.paragraphs ?? []) {
      for (const line of para.lines ?? []) {
        for (const word of line.words ?? []) {
          if (word.text && word.bbox) {
            words.push({ text: word.text, bbox: word.bbox });
          }
        }
      }
    }
  }
  return words;
}

export async function readTimetableImage(
  image: File,
  onProgress?: (fraction: number) => void,
  geminiApiKey?: string,
): Promise<LectureDraft[]> {
  const key = (geminiApiKey ?? readGeminiApiKey()).trim();
  if (key) {
    return readWithGeminiVision(image, key, onProgress);
  }

  // Preprocess image first for sharper text & guaranteed browser decoding.
  onProgress?.(0.08);
  const canvas = await preprocessForOcr(image);
  onProgress?.(0.15);

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const { createWorker, PSM } = await import("tesseract.js");
  const worker = await createWorker("eng", 1, {
    workerPath: `${origin}/tesseract/worker.min.js`,
    corePath: `${origin}/tesseract`,
    langPath: `${origin}/tesseract`,
    gzip: true,
    workerBlobURL: false,
    logger: (message) => {
      if (message.status === "recognizing text") {
        onProgress?.(0.2 + message.progress * 0.75);
      }
    },
  });

  try {
    // SPARSE_TEXT preserves isolated table cells & headers better on bordered grids.
    await worker.setParameters({
      tessedit_pageseg_mode: PSM.SPARSE_TEXT,
      preserve_interword_spaces: "1",
    });
    const sparse = await worker.recognize(canvas, {}, { blocks: true, text: true });
    let words = collectWords(sparse.data.blocks);

    // If a 2D grid header was found, re-read the narrow left label column with SINGLE_COLUMN
    // so every row label (day or time slot) is captured accurately.
    const leftBound = detectFirstGridColumnLeft(words);
    if (leftBound !== null && leftBound > 40) {
      const cropW = Math.min(canvas.width, Math.ceil(leftBound + 12));
      const strip = document.createElement("canvas");
      strip.width = cropW;
      strip.height = canvas.height;
      const sctx = strip.getContext("2d");
      if (sctx) {
        sctx.drawImage(canvas, 0, 0, cropW, canvas.height, 0, 0, cropW, canvas.height);
        await worker.setParameters({
          tessedit_pageseg_mode: PSM.SINGLE_COLUMN,
          preserve_interword_spaces: "1",
        });
        const leftRes = await worker.recognize(strip, {}, { blocks: true, text: true });
        const leftWords = collectWords(leftRes.data.blocks);
        if (leftWords.length > 0) {
          words = [
            ...leftWords,
            ...words.filter((w) => (w.bbox.x0 + w.bbox.x1) / 2 >= leftBound),
          ];
        }
      }
    }

    let drafts = parseTimetableWords(words, sparse.data.text);

    // Also try AUTO mode for list-style or paragraph timetables and keep whichever finds more.
    if (drafts.length < 3) {
      await worker.setParameters({
        tessedit_pageseg_mode: PSM.AUTO,
        preserve_interword_spaces: "1",
      });
      const autoRes = await worker.recognize(canvas, {}, { blocks: true, text: true });
      const autoDrafts = parseTimetableWords(collectWords(autoRes.data.blocks), autoRes.data.text);
      if (autoDrafts.length > drafts.length) {
        drafts = autoDrafts;
      } else if (drafts.length === 0) {
        drafts = parseTimetableText(autoRes.data.text);
      }
    }

    onProgress?.(1);
    return drafts;
  } finally {
    await worker.terminate();
  }
}
