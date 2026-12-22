import { cleanOcrText, extractStrict, extractNutrientSmart } from "./extractorUtils";

export const extractBackLabel = (rawText = "") => {
  const text = cleanOcrText(rawText);
  const flat = text.replace(/\n/g, " ");

  // Ingredients (cut off before CONTAINS / Nutrition / Energy / Per 100g)
  let ingredients = extractStrict(text, [
    /(?:ingredients?|composition)\s*[:\-]?\s*([\s\S]{5,450}?)(?=CONTAINS\b|allergen|nutrition|per\s*100\s*g|energy\b|m\.?r\.?p|fssai|batch|manufactured|marketed|$)/i,
    /(?:ingredients?|composition)\s*[:\-]?\s*([^\n]{5,350})/i
  ]);
  if (ingredients !== "Not Detected") {
    ingredients = ingredients
      .replace(/\bPer\s*100\s*g\b.*$/i, "")
      .replace(/\bEnergy\b.*$/i, "")
      .replace(/\bProtein\b.*$/i, "")
      .replace(/\bCarbohydrate\b.*$/i, "")
      .replace(/\bTotal\s*Sugars?\b.*$/i, "")
      .replace(/\s{2,}/g, " ")
      .trim();
  }

  // Allergens: handle both "Allergen Info:" and "CONTAINS WHEAT, MILK."
  const allergens = extractStrict(flat, [
    /(?:allergen\s*(?:info|information|advice|warning)?)\s*[:\-]?\s*([^.\n]{3,150})/i,
    /(?:CONTAINS)\s+([A-Z,\s]+?)(?=\.|Total|Energy|Protein|FSSAI|M\.?R\.?P|Batch|$)/
  ]);

  const mrpRaw = extractStrict(flat, [
    /(?:m\.?\s*r\.?\s*p\.?|max\.?\s*retail\s*price)\s*(?:\([^)]*\))?\s*[:\-]?\s*(?:rs\.?|₹|inr)?\s*(\d+(?:\.\d{1,2})?)/i
  ]);
  const mrp = mrpRaw !== "Not Detected" ? `₹${mrpRaw}` : "Not Detected";

  const batchNo = extractStrict(flat, [
    /(?:batch\s*(?:no\.?|number)?|lot\s*(?:no\.?|number)?|b\.?\s*no\.?)\s*[:\-]?\s*([A-Za-z0-9\-\/]{3,25})/i
  ]);

  const mfgDate = extractStrict(flat, [
    /(?:mfg\.?|mfd\.?|pkd\.?|packed\s*on)\s*(?:date)?\s*[:\-]?\s*(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4}|[A-Za-z]{3,9}\s+\d{2,4})/i
  ]);

  const expiryDate = extractStrict(flat, [
    /(?:exp\.?|expiry|use\s*by|best\s*before)\s*(?:date)?\s*[:\-]?\s*(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4}|[A-Za-z]{3,9}\s+\d{2,4}|\d+\s*(?:months?|days?|years?))/i
  ]);

  const fssai = extractStrict(flat, [
    /(?:fssai|lic\.?\s*no\.?)\s*[:\-]?\s*(\d{14})/i,
    /\b(\d{14})\b/
  ]);

  // Manufacturer: reject if it accidentally captures "Saturated Fat" or nutrition words
  let manufacturer = extractStrict(text, [
    /(?:manufactured\s*by|mfg\.?\s*by|marketed\s*by|packed\s*by)\s*[:\-]?\s*([^\n]{5,200})/i
  ]);
  if (/(saturated\s*fat|total\s*fat|protein|carbohydrate|energy|sugar)/i.test(manufacturer)) {
    manufacturer = "Not Detected";
  }

  const customerCare = extractStrict(flat, [
    /(?:customer\s*care|consumer\s*care|toll\s*free|helpline)\s*[:\-]?\s*([0-9\-\s+]{8,18}|[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/i,
    /\b(1800[\-\s]?\d{3,4}[\-\s]?\d{3,4})\b/
  ]);

  const storage = extractStrict(text, [
    /(?:storage(?:\s*instructions?)?|store\s+in)\s*[:\-]?\s*([^\n]{5,150})/i
  ]);

  return {
    ingredients,
    allergens,
    energy: extractNutrientSmart(flat, "\\benergy\\b|\\bcalories\\b", true),
    protein: extractNutrientSmart(flat, "\\bprotein\\b"),
    carbohydrates: extractNutrientSmart(flat, "carbohydrates?|\\bcarbs\\b"),
    totalSugar: extractNutrientSmart(flat, "total\\s*sugars?|\\bsugars?\\b"),
    addedSugar: extractNutrientSmart(flat, "added\\s*sugars?"),
    dietaryFiber: extractNutrientSmart(flat, "dietary\\s*fib(?:er|re)|\\bfib(?:er|re)\\b"),
    totalFat: extractNutrientSmart(flat, "total\\s*fat"),
    saturatedFat: extractNutrientSmart(flat, "saturated\\s*fat"),
    transFat: extractNutrientSmart(flat, "trans\\s*fat"),
    cholesterol: extractNutrientSmart(flat, "cholesterol"),
    sodium: extractNutrientSmart(flat, "sodium|\\bsalt\\b"),
    mrp,
    batchNo,
    mfgDate,
    expiryDate,
    fssai,
    manufacturer,
    customerCare,
    storage,
  };
};
