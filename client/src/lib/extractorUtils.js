export const cleanOcrText = (text = "") => {
  return text
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/[|¦\[\]]/g, " ")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[–—]/g, "-")
    .replace(/keal|kca1|kcaI/gi, "kcal")
    .replace(/(\d)s00/gi, "$1500")
    .replace(/lodised/gi, "Iodised")
    .replace(/[\t]+/g, " ")
    .replace(/ {2,}/g, " ")
    .replace(/\n{2,}/g, "\n")
    .trim();
};

export const extractStrict = (text, patterns, fallback = "Not Detected") => {
  if (!text) return fallback;
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match && match[1]) {
      const cleaned = match[1].trim().replace(/^[:\-.,;\s]+|[:\-.,;\s]+$/g, "");
      if (cleaned.length >= 2) return cleaned;
    }
  }
  return fallback;
};

// Side-by-side nutrition table & OCR digit-swap tolerant matcher
export const extractNutrientSmart = (text, labelRegex, isEnergy = false) => {
  if (!text) return "Not Detected";
  const flat = text.replace(/\n/g, " ");

  if (isEnergy) {
    const m = flat.match(new RegExp(`(?:${labelRegex})\\s*[:\\-]?\\s*(\\d+(?:[.,]\\d+)?)\\s*(?:kcal|kj|cal)`, "i"));
    if (m && m[1]) return `${m[1].replace(",", ".")} kcal`;
    return "Not Detected";
  }

  // Match number + g/mg OR Tesseract misread ending in '9' (e.g., 69.09 -> 69.0 g, 2009 -> 200 g)
  const re = new RegExp(`(?:${labelRegex})\\s*[:\\-]?\\s*(\\d+(?:[.,]\\d+)?)\\s*(mg|mcg|g|9)?\\b`, "i");
  const m = flat.match(re);
  if (!m || !m[1]) return "Not Detected";

  let num = m[1].replace(",", ".");
  let unit = (m[2] || "g").toLowerCase();
  if (unit === "9") unit = "g";

  // If unit got glued to digits (e.g. 2009 -> 20.0 g, 69.09 -> 69.0 g, 159 -> 15 g)
  if (!m[2] && num.endsWith("9") && num.length >= 2) {
    num = num.slice(0, -1);
  }
  return `${num} ${unit}`;
};
