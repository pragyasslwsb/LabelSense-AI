import { cleanOcrText, extractStrict } from "./extractorUtils";

export const extractFrontLabel = (rawText = "") => {
  const text = cleanOcrText(rawText);

  const productName = extractStrict(text, [
    /(?:product\s*name|item\s*name)\s*[:\-]\s*([^\n]{3,60})/i
  ]);

  const brandName = extractStrict(text, [
    /(?:brand)\s*[:\-]\s*([A-Za-z0-9 &'.\-]{2,40})/i
  ]);

  const netWeight = extractStrict(text, [
    /(?:net\s*(?:wt\.?|weight|qty\.?|quantity|vol\.?|volume))\s*[:\-]?\s*(\d+(?:\.\d+)?\s*(?:g|gm|gms|kg|ml|l|ltr|oz))/i
  ]);

  const servingSize = extractStrict(text, [
    /(?:serving\s*size|serve\s*size)\s*[:\-]?\s*(\d+(?:\.\d+)?\s*(?:g|gm|ml|biscuit|piece|tbsp|tsp|cup|bar|pack))/i
  ]);

  const vegNonVeg = /(?:100%\s*veg|\bvegetarian\b|\bveg\b)/i.test(text)
    ? "Veg"
    : /(?:non[\s\-]?veg|contains\s*egg)/i.test(text)
    ? "Non-Veg"
    : "Not Detected";

  const claimMatches = text.match(
    /(no\s+added\s+sugar|sugar\s*free|zero\s+sugar|high\s+protein|source\s+of\s+protein|rich\s+in\s+fiber|whole\s*grain|zero\s+trans\s+fat|trans\s+fat\s+free|cholesterol\s+free|gluten\s+free|lactose\s+free|organic|100%\s+natural|no\s+preservatives)/gi
  );
  const claims = claimMatches ? [...new Set(claimMatches.map((c) => c.trim()))].join(", ") : "Not Detected";

  return { productName, brandName, netWeight, servingSize, vegNonVeg, claims };
};
