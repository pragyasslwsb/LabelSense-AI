import { createWorker } from "tesseract.js";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { extractBack } from "../src/lib/backExtractor.js";
import { extractFront } from "../src/lib/frontExtractor.js";
import { matchHeader, matchPrefix, stripMatchedPrefix } from "../src/lib/extractorUtils.js";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const projectDir = path.resolve(scriptDir, "..");
const inputDir = path.join(projectDir, "test-labels");
const outputDir = path.join(inputDir, "_out");
const imagePattern = /^(.*)-(front|back)\.(jpe?g|png|webp)$/i;
const candidateModes = [
  { name: "single-block", value: "6" },
  { name: "automatic", value: "3" },
  { name: "sparse-text", value: "11" },
];
const requestedMode = process.argv.slice(2).find((arg) => arg === "--baseline" || arg === "--after");

function cleanName(value) {
  return value.replace(/[<>:"/\\|?*]/g, "_");
}

function normalizeText(value) {
  return String(value || "").replace(/\s+/g, " ").trim();
}

function confidenceScale(value) {
  return Number.isFinite(value) && value >= 0 ? Math.max(0, Math.min(1, value / 100)) : null;
}

function extractLayout(blocks) {
  const lines = [];
  const words = [];
  for (const block of blocks || []) {
    for (const paragraph of block.paragraphs || []) {
      for (const line of paragraph.lines || []) {
        const lineIndex = lines.length;
        lines.push({
          text: line.text,
          bbox: line.bbox,
          confidence: confidenceScale(line.confidence),
          index: lineIndex,
        });
        for (const word of line.words || []) {
          words.push({
            text: word.text,
            bbox: word.bbox,
            confidence: confidenceScale(word.confidence),
            lineIndex,
          });
        }
      }
    }
  }
  return { lines, words };
}

function scoreResult(result) {
  const validWords = result.words.filter((word) => /[a-z0-9]{2,}/i.test(word.text || ""));
  const confidenceValues = validWords.map((word) => word.confidence).filter(Number.isFinite);
  const meanConfidence = confidenceValues.length
    ? confidenceValues.reduce((sum, value) => sum + value, 0) / confidenceValues.length
    : 0;
  return {
    validWordCount: validWords.length,
    meanWordConfidence: meanConfidence,
    score: meanConfidence * Math.sqrt(validWords.length),
  };
}

function flattenFields(report) {
  const fields = {};
  function visit(value, key) {
    if (value && typeof value === "object" && Object.hasOwn(value, "status") && Object.hasOwn(value, "value")) {
      fields[key] = {
        status: value.status,
        value: value.value,
        source: value.source,
        confidence: value.confidence,
        note: value.note,
        evidence: value.evidence || [],
        guards: value.guards || [],
      };
      return;
    }
    if (value && typeof value === "object" && !Array.isArray(value)) {
      for (const [childKey, childValue] of Object.entries(value)) visit(childValue, `${key}.${childKey}`);
    }
  }
  for (const [side, values] of Object.entries(report)) {
    for (const [key, value] of Object.entries(values)) visit(value, `${side}.${key}`);
  }
  return fields;
}

function valueForPrint(value) {
  if (value === null || value === undefined || value === "") return "Not detected";
  if (Array.isArray(value)) return value.join(", ");
  if (typeof value === "object") return JSON.stringify(value);
  return String(value).replace(/\r?\n/g, " ");
}

function evidenceForPrint(evidence) {
  if (!evidence?.length) return "-";
  return evidence.map((item) => `line ${Number.isInteger(item.index) ? item.index + 1 : "-"}: ${item.line}`).join(" | ");
}

function guardsForPrint(guards) {
  if (!guards?.length) return "-";
  return guards.map((guard) => `${guard.name}=${guard.passed ? "pass" : "fail"}${guard.note ? ` (${guard.note})` : ""}`).join("; ");
}

function countStatuses(fields) {
  return Object.values(fields).reduce((counts, field) => {
    counts[field.status] += 1;
    return counts;
  }, { detected: 0, uncertain: 0, missing: 0 });
}

function classifyMissing(fieldName, field, product) {
  const [side, group, leaf] = fieldName.split(".");
  const text = side === "front" ? product.frontText : product.backText;
  const lines = text.split(/\r?\n/);
  if (group === "nutrition") {
    const aliases = {
      energy: ["energy", "calories"],
      protein: ["protein"],
      carbohydrates: ["carbohydrate", "carbohydrates"],
      totalSugars: ["total sugars", "sugars total"],
      addedSugars: ["added sugars"],
      totalFat: ["total fat"],
      saturatedFat: ["saturated fat"],
      transFat: ["trans fat"],
      sodium: ["sodium"],
    }[leaf] || [leaf];
    const row = lines.map((line) => ({ line, match: matchPrefix(line, aliases) })).find((entry) => entry.match);
    if (row?.match.approximate) return "(b) heading/row name appears garbled";
    if (row && /[\dOoIl|]/.test(stripMatchedPrefix(row.line, row.match))) return "(c) clean row and value are present; extraction logic missed it";
    return "(a) row/value is absent from the recognized text";
  }

  const headerKey = {
    ingredients: "ingredients",
    allergensDetected: "allergens",
    manufacturer: "manufacturer",
    marketer: "marketer",
    packedBy: "packedBy",
    address: "address",
    fssai: "fssai",
    mrp: "mrp",
    batch: "batch",
    manufacturingDate: "manufacturingDate",
    expiryDate: "bestBefore",
    storage: "storage",
    netQuantity: "netQuantity",
    variant: "variant",
  }[group];
  if (headerKey) {
    const found = lines.map((line) => ({ line, match: matchHeader(line) }))
      .find((entry) => entry.match?.key === headerKey);
    if (found?.match.approximate) return "(b) heading is present but garbled/spelled differently";
    if (found && stripMatchedPrefix(found.line, found.match)) return "(c) clean heading/value are present; extraction logic missed it";
    if (found) return "(a) heading is present but its value is absent from the recognized text";
  }
  if (field.note.includes("Heading found but value could not be read")) return "(a) heading was read but no usable value was returned";
  return "(a) no matching text was found";
}

function collectPairs(entries) {
  const pairs = new Map();
  for (const entry of entries) {
    const match = entry.name.match(imagePattern);
    if (!match || !entry.isFile()) continue;
    const name = match[1];
    const side = match[2].toLowerCase();
    const pair = pairs.get(name) || {};
    pair[side] = path.join(inputDir, entry.name);
    pairs.set(name, pair);
  }
  return [...pairs.entries()]
    .filter(([, pair]) => pair.front && pair.back)
    .map(([name, pair]) => ({ name, ...pair }))
    .sort((left, right) => left.name.localeCompare(right.name));
}

async function recognize(worker, imagePath, useCandidates, progressLabel) {
  const modes = useCandidates ? candidateModes : [candidateModes[0]];
  let best = null;
  for (let index = 0; index < modes.length; index += 1) {
    const mode = modes[index];
    await worker.setParameters({
      tessedit_pageseg_mode: mode.value,
      preserve_interword_spaces: useCandidates ? "1" : "0",
    });
    process.stdout.write(`${progressLabel}: ${mode.name} (${index + 1}/${modes.length})\n`);
    const { data } = await worker.recognize(imagePath, {}, { blocks: true });
    const layout = extractLayout(data.blocks);
    const result = {
      text: data.text || "",
      ...layout,
      overallConfidence: confidenceScale(data.confidence),
      mode: mode.name,
    };
    const score = scoreResult(result);
    result.score = score;
    if (!best || score.score > best.score.score) best = result;
  }
  return best;
}

function printReport(products, comparison = null) {
  const lines = ["Label extraction measurement", ""];
  lines.push("Image preparation: Node uses raw images; browser canvas preprocessing is not run here and still needs manual testing.");
  const overall = { detected: 0, uncertain: 0, missing: 0 };
  for (const product of products) {
    lines.push(`Product: ${product.name}`);
    lines.push(`Selected settings: front=${product.frontMode} (score=${product.frontScore.score.toFixed(3)}, mean confidence=${product.frontScore.meanWordConfidence.toFixed(3)}, words=${product.frontScore.validWordCount}); back=${product.backMode} (score=${product.backScore.score.toFixed(3)}, mean confidence=${product.backScore.meanWordConfidence.toFixed(3)}, words=${product.backScore.validWordCount})`);
    lines.push(`Front raw text (${product.name}-front.txt):`);
    lines.push(product.frontText || "[No text returned]");
    lines.push(`Back raw text (${product.name}-back.txt):`);
    lines.push(product.backText || "[No text returned]");
    lines.push("Fields:");
    lines.push("  Field | Status | Value | Evidence line(s) | Guard result(s)");
    for (const [key, field] of Object.entries(product.fields)) {
      lines.push(`  ${key} | ${field.status} | ${valueForPrint(field.value)} | ${evidenceForPrint(field.evidence)} | ${guardsForPrint(field.guards)}`);
    }
    const missingFields = Object.entries(product.fields).filter(([, field]) => field.status === "missing");
    lines.push("Missing-field cause classification:");
    if (missingFields.length) {
      for (const [key, field] of missingFields) lines.push(`  ${key}: ${classifyMissing(key, field, product)}`);
    } else {
      lines.push("  None");
    }
    const counts = countStatuses(product.fields);
    for (const key of Object.keys(overall)) overall[key] += counts[key];
    lines.push(`Counts: detected=${counts.detected}, uncertain=${counts.uncertain}, missing=${counts.missing}`);
    lines.push("");
  }

  lines.push(`TOTAL: detected=${overall.detected}, uncertain=${overall.uncertain}, missing=${overall.missing}`);
  lines.push("Wrong-value adjudication: review detected and uncertain values against their printed evidence lines; this script does not label a value wrong automatically.");
  if (comparison) {
    lines.push("");
    lines.push("BEFORE vs AFTER");
    for (const item of comparison.products) {
      lines.push(`${item.name}: detected ${item.before.detected} -> ${item.after.detected} (${item.delta.detected >= 0 ? "+" : ""}${item.delta.detected}); uncertain ${item.before.uncertain} -> ${item.after.uncertain}; missing ${item.before.missing} -> ${item.after.missing}`);
      for (const field of item.worse) lines.push(`  WORSE: ${field}`);
      for (const field of item.changed) lines.push(`  VALUE CHANGED: ${field}`);
    }
    lines.push(`TOTAL: detected ${comparison.before.detected} -> ${comparison.after.detected}; uncertain ${comparison.before.uncertain} -> ${comparison.after.uncertain}; missing ${comparison.before.missing} -> ${comparison.after.missing}`);
  }
  return lines.join("\n");
}

function compareProducts(beforeProducts, afterProducts) {
  const rank = { missing: 0, uncertain: 1, detected: 2 };
  const beforeByName = new Map(beforeProducts.map((item) => [item.name, item]));
  const afterByName = new Map(afterProducts.map((item) => [item.name, item]));
  const comparison = { products: [], before: { detected: 0, uncertain: 0, missing: 0 }, after: { detected: 0, uncertain: 0, missing: 0 } };

  for (const name of new Set([...beforeByName.keys(), ...afterByName.keys()])) {
    const before = beforeByName.get(name);
    const after = afterByName.get(name);
    const beforeCounts = before ? countStatuses(before.fields) : { detected: 0, uncertain: 0, missing: 0 };
    const afterCounts = after ? countStatuses(after.fields) : { detected: 0, uncertain: 0, missing: 0 };
    for (const key of Object.keys(comparison.before)) {
      comparison.before[key] += beforeCounts[key];
      comparison.after[key] += afterCounts[key];
    }
    const worse = [];
    const changed = [];
    for (const fieldName of new Set([...Object.keys(before?.fields || {}), ...Object.keys(after?.fields || {})])) {
      const oldField = before?.fields[fieldName];
      const newField = after?.fields[fieldName];
      if (oldField && newField && rank[newField.status] < rank[oldField.status]) worse.push(`${fieldName}: ${oldField.status} -> ${newField.status}`);
      if (oldField && newField && JSON.stringify(oldField.value) !== JSON.stringify(newField.value)) changed.push(`${fieldName}: "${valueForPrint(oldField.value)}" -> "${valueForPrint(newField.value)}"`);
      if (oldField && !newField) worse.push(`${fieldName}: no longer present`);
      if (!oldField && newField && newField.status === "missing") worse.push(`${fieldName}: newly missing`);
    }
    comparison.products.push({ name, before: beforeCounts, after: afterCounts, delta: { detected: afterCounts.detected - beforeCounts.detected }, worse, changed });
  }
  return comparison;
}

async function main() {
  process.stdout.write("Image preparation: Node uses raw images; browser canvas preprocessing needs a separate manual test.\n");
  if (!existsSync(inputDir)) {
    throw new Error(`Image folder not found: ${inputDir}. Add <product>-front.jpg and <product>-back.jpg pairs, then rerun this script.`);
  }

  const entries = await readdir(inputDir, { withFileTypes: true });
  const pairs = collectPairs(entries);
  if (!pairs.length) {
    throw new Error(`No complete front/back image pairs found in ${inputDir}. Expected matching names like sample-front.jpg and sample-back.jpg.`);
  }

  const baselineDataPath = path.join(outputDir, "baseline.json");
  const mode = requestedMode || (existsSync(baselineDataPath) ? "--after" : "--baseline");
  const useCandidates = mode === "--after";
  const previous = useCandidates ? JSON.parse(await readFile(baselineDataPath, "utf8")) : null;
  await mkdir(outputDir, { recursive: true });

  const worker = await createWorker("eng", 1, { logger: () => {} });
  const products = [];
  try {
    for (const pair of pairs) {
      const front = await recognize(worker, pair.front, useCandidates, `${pair.name} - front`);
      const back = await recognize(worker, pair.back, useCandidates, `${pair.name} - back`);
      await writeFile(path.join(outputDir, `${cleanName(pair.name)}-front.txt`), front.text, "utf8");
      await writeFile(path.join(outputDir, `${cleanName(pair.name)}-back.txt`), back.text, "utf8");
      const fields = flattenFields({
        front: extractFront(front),
        back: extractBack(back),
      });
      products.push({
        name: pair.name,
        frontMode: front.mode,
        backMode: back.mode,
        frontScore: front.score,
        backScore: back.score,
        frontText: front.text,
        backText: back.text,
        fields,
      });
    }
  } finally {
    await worker.terminate();
  }

  const comparison = previous ? compareProducts(previous.products, products) : null;
  const report = printReport(products, comparison);
  const fileStem = previous ? "after" : "baseline";
  await writeFile(path.join(outputDir, `${fileStem}.json`), JSON.stringify({ products }, null, 2), "utf8");
  await writeFile(path.join(outputDir, `${fileStem}.txt`), report, "utf8");
  process.stdout.write(`${report}\n`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
