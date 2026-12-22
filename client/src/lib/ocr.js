import { createWorker } from "tesseract.js";

const RECOGNITION_MODES = [
  { name: "single-block", value: "6" },
  { name: "automatic", value: "3" },
  { name: "sparse-text", value: "11" },
];

function clampConfidence(value) {
  return Number.isFinite(value) && value >= 0 ? Math.max(0, Math.min(1, value / 100)) : null;
}

async function preprocessImage(file) {
  const bitmap = await createImageBitmap(file);
  const longSide = Math.max(bitmap.width, bitmap.height);
  const scale = longSide >= 2000
    ? (longSide > 3000 ? 2400 / longSide : 1)
    : Math.min(3, 2400 / longSide);
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) {
    bitmap.close();
    throw new Error("Image preprocessing is unavailable in this browser.");
  }

  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const image = context.getImageData(0, 0, width, height);
  for (let index = 0; index < image.data.length; index += 4) {
    const gray = image.data[index] * 0.299 + image.data[index + 1] * 0.587 + image.data[index + 2] * 0.114;
    const adjusted = Math.max(0, Math.min(255, (gray - 128) * 1.08 + 128));
    image.data[index] = adjusted;
    image.data[index + 1] = adjusted;
    image.data[index + 2] = adjusted;
  }
  context.putImageData(image, 0, 0);
  return canvas;
}

function collectLayout(blocks) {
  const lines = [];
  const words = [];

  for (const block of blocks || []) {
    for (const paragraph of block.paragraphs || []) {
      for (const line of paragraph.lines || []) {
        const lineIndex = lines.length;
        lines.push({
          text: line.text,
          bbox: line.bbox,
          confidence: clampConfidence(line.confidence),
          index: lineIndex,
        });
        for (const word of line.words || []) {
          words.push({
            text: word.text,
            bbox: word.bbox,
            confidence: clampConfidence(word.confidence),
            lineIndex,
          });
        }
      }
    }
  }

  return { lines, words };
}

function scoreResult(words) {
  const validWords = words.filter((word) => /[a-z0-9]{2,}/i.test(word.text || ""));
  const confidenceValues = validWords.map((word) => word.confidence).filter(Number.isFinite);
  const meanConfidence = confidenceValues.length
    ? confidenceValues.reduce((sum, confidence) => sum + confidence, 0) / confidenceValues.length
    : 0;
  return meanConfidence * Math.sqrt(validWords.length);
}

export async function createOcrWorker(onProgress = () => {}) {
  let activeModeIndex = 0;
  const worker = await createWorker("eng", 1, {
    logger: (message) => {
      if (message.status === "recognizing text") {
        onProgress((activeModeIndex + message.progress) / RECOGNITION_MODES.length);
      }
    },
  });

  return {
    async recognize(file) {
      const image = await preprocessImage(file);
      let bestResult = null;
      let bestScore = -1;

      for (let index = 0; index < RECOGNITION_MODES.length; index += 1) {
        activeModeIndex = index;
        const mode = RECOGNITION_MODES[index];
        await worker.setParameters({
          tessedit_pageseg_mode: mode.value,
          preserve_interword_spaces: "1",
        });
        const { data } = await worker.recognize(image, {}, { blocks: true });
        const { lines, words } = collectLayout(data.blocks);
        const score = scoreResult(words);
        if (score > bestScore) {
          bestScore = score;
          bestResult = {
            text: data.text || "",
            lines,
            words,
            overallConfidence: clampConfidence(data.confidence),
            selectedMode: mode.name,
          };
        }
      }

      return bestResult;
    },
    terminate: () => worker.terminate(),
  };
}

// === POWERSHELL_OCR_MIN_WORDS_GUARD ===
export function pickBestOcrCandidate(candidates = []) {
  if (!Array.isArray(candidates) || candidates.length === 0) return null;
  const scored = candidates.map((c) => {
    const text = String(c?.text || "").trim();
    const words = text.split(/\s+/).filter(Boolean);
    const wordPenalty = words.length < 4 ? 0.25 : 1;
    const baseScore = typeof c?.score === "number" ? c.score : (c?.confidence || 0) * Math.sqrt(Math.max(words.length, 1));
    return { c, finalScore: baseScore * wordPenalty };
  });
  scored.sort((a, b) => b.finalScore - a.finalScore);
  return scored[0].c;
}
