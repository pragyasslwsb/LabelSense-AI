import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { extractBack } from "../src/lib/backExtractor.js";
import { matchHeader } from "../src/lib/extractorUtils.js";
import { extractFront } from "../src/lib/frontExtractor.js";

export const fixtures = [
  {
    name: "snack",
    front: [
      "CEE sue +E) \\ = / bh)",
      "CrispWay",
      "Potato Chips",
      "Snack",
      "Variant: spicy",
      "Baked",
      "Organic",
      "Net Wt: 50 g",
    ],
    back: [
      "Ingredients: potatoes, vegetable oil, salt",
      "Nutrition Information",
      "Per 100 g | Per serve | % RDA",
      "Energy (kcal): 500 150 25",
      "Protein (g): 7 2.1 14",
      "Total carbohydrates (g): 65 19.5 20",
      "Total sugars (g): 12 3.6 8",
      "Added sugars (g): 6 1.8 4",
      "Total fat (g): 25 7.5 12",
      "Saturated fat (g): 10 3 15",
      "Trans fat (g): 0 0 0",
      "Sodium (mg): 500 150 8",
      "Contains: milk, soy",
      "Manufactured by: Good Foods Limited",
      "Address: 10 Market Road, Mumbai 400001",
      "FSSAI Lic No: 12345678901234",
      "Barcode: 4006381333931",
      "MRP: Rs. 35.00",
      "Batch No: A123",
      "Mfg Date: 01/2025",
      "Best before: 6 months from manufacture",
      "Storage: Store in a cool, dry place.",
    ],
  },
  {
    name: "beverage",
    front: ["River Crest", "Orange Juice", "Beverage", "Flavour: orange", "No added sugar", "Net Quantity: 200 ml"],
    back: [
      "Ingredients: water, orange juice, sugar",
      "Nutrition Facts",
      "Per 100 ml",
      "Energy (kJ): 180",
      "Protein (g): 0",
      "Carbohydrates (g): 10",
      "Total sugars (g): 9",
      "Added sugars (g): 4",
      "Total fat (g): 0",
      "Saturated fat (g): 0",
      "Trans fat (g): 0",
      "Sodium (mg): 5",
      "Allergen Information: soy",
      "Marketed by: River Crest Foods",
      "Address: 22 Lake Road, Pune 411001",
      "FSSAI: 12345678901234",
      "Barcode: 4006381333931",
      "MRP Rs 25",
      "Lot: B2026",
      "Mfd: Jan 2026",
      "Use by: 12/2026",
      "Storage: Keep refrigerated after opening.",
    ],
  },
  {
    name: "bakery",
    front: ["North Mill", "Oat Biscuits", "Bakery", "Variant: classic", "Net Wt: 100 g"],
    back: [
      "Ingredients: oats, wheat flour, vegetable oil",
      "Nutritional Facts",
      "Per 100 g",
      "Energy (kcal): 450",
      "Protein (g): 8",
      "Carbohydrates (g): 68",
      "Total sugars (g): 18",
      "Added sugars (g): 12",
      "Total fat (g): 16",
      "Saturated fat (g): 5",
      "Trans fat (g): 0",
      "Sodium (mg): 350",
      "Contains: ADDED",
      "Manufactured by:",
      "North Mill Bakers Private Limited",
      "Address: 4 Bakery Lane, Jaipur 302001",
      "FSSAI Lic No: 1234567890123",
      "Barcode: 4006381333932",
      "Batch No: atoes",
      "Mfg Date: 12/2025",
      "Best before: 6 months from manufacture",
      "Storage: Store in an airtight container.",
    ],
  },
  {
    name: "instant",
    front: ["Quick Bowl", "Instant Noodles", "Instant", "Net Quantity: 70 g"],
    back: [
      "lngredients: wheat flour, palm oil, salt",
      "Nutrition Information",
      "Per serving",
      "Energy (kcal): 310",
      "Protein (g): 8",
      "Carbohydrate (g): 45",
      "Total sugars (g): 3",
      "Added sugars (g): 0",
      "Total fat (g): 11",
      "Saturated fat (g): 5",
      "Trans fat (g): 0",
      "Sodium (mg): 900",
      "Contains: wheat",
      "Packed by: Quick Bowl Manufacturing",
      "Address: 8 Industrial Estate, Delhi 110001",
      "FSSAI Lic No: 12345678901234",
      "Barcode: 4006381333931",
      "Batch: N2026",
      "Best before 6 months from manufacture",
      "Storage: Store in a cool, dry place.",
    ],
  },
];

export function makeOcr(lines) {
  const layout = lines.map((text, index) => ({
    text,
    index,
    bbox: { x0: 0, y0: index * 24, x1: 320, y1: index * 24 + 18 },
    confidence: null,
  }));
  return { text: lines.join("\n"), lines: layout, words: [] };
}

function makeConfidentOcr(lines) {
  const layout = lines.map((text, index) => ({
    text,
    index,
    bbox: { x0: 0, y0: index * 24, x1: 320, y1: index * 24 + 18 },
    confidence: 0.9,
  }));
  const words = lines.flatMap((line, lineIndex) => (line.match(/[a-z0-9]+/gi) || []).map((text) => ({
    text,
    lineIndex,
    confidence: 0.9,
  })));
  return { text: lines.join("\n"), lines: layout, words };
}

export function collectFields(report) {
  const result = {};
  for (const [side, fields] of Object.entries(report)) {
    for (const [key, field] of Object.entries(fields)) {
      if (key === "nutrition") {
        for (const [nutrient, value] of Object.entries(field)) result[`${side}.${key}.${nutrient}`] = value;
      } else {
        result[`${side}.${key}`] = field;
      }
    }
  }
  return result;
}

function runFixtures() {
  assert.equal(matchHeader("Total carbohydrates (g): 65")?.key, undefined, "A short heading alias must not split an unrelated row.");
  let totals = { detected: 0, uncertain: 0, missing: 0 };
  for (const fixture of fixtures) {
    const report = {
      front: extractFront(makeOcr(fixture.front)),
      back: extractBack(makeOcr(fixture.back)),
    };
    const fields = collectFields(report);
    for (const field of Object.values(fields)) {
      totals[field.status] += 1;
      if (field.value !== null) assert.ok(field.evidence.length > 0, `${fixture.name}: non-missing field has no evidence`);
    }
    for (const [name, field] of Object.entries(report.front)) {
      if (field.value !== null) assert.equal(field.source, "front", `${fixture.name}: front field crossed sources (${name})`);
    }
    for (const [name, field] of Object.entries(report.back)) {
      if (name === "nutrition") {
        for (const [nutrient, value] of Object.entries(field)) {
          if (value.value !== null) assert.equal(value.source, "back", `${fixture.name}: ${nutrient} crossed sources`);
        }
      } else if (field.value !== null) {
        assert.equal(field.source, "back", `${fixture.name}: back field crossed sources (${name})`);
      }
    }
    assert.equal(report.front.productName.value, fixture.name === "snack" ? "Potato Chips" : fixture.name === "beverage" ? "Orange Juice" : fixture.name === "bakery" ? "Oat Biscuits" : "Instant Noodles");
    assert.equal(report.back.ingredients.status, "uncertain", `${fixture.name}: null confidence should not become detected`);
    if (fixture.name === "snack") {
      assert.equal(report.front.category.value, "Snacks");
      assert.equal(report.front.netQuantity.value, "50 g");
      assert.equal(report.back.manufacturer.value, "Good Foods Limited");
      assert.equal(report.back.mrp.value, "₹35.00");
    }
    if (fixture.name === "bakery") assert.equal(report.back.manufacturer.value, "North Mill Bakers Private Limited");
    if (fixture.name === "instant") assert.match(report.back.ingredients.note, /Heading matched approximately/i);
    if (process.argv.includes("--verbose")) {
      for (const [name, field] of Object.entries(fields)) {
        if (field.value === null) continue;
        const evidence = field.evidence.map((item) => `line ${item.index + 1}: ${item.line}`).join(" | ");
        const guards = field.guards.map((guard) => `${guard.name}=${guard.passed ? "pass" : "fail"}`).join(", ");
        console.log(`  ${name} | ${field.status} | ${JSON.stringify(field.value)} | ${evidence} | ${guards}`);
      }
    }
    console.log(`${fixture.name}: ${Object.values(fields).filter((field) => field.status === "detected").length} detected, ${Object.values(fields).filter((field) => field.status === "uncertain").length} uncertain, ${Object.values(fields).filter((field) => field.status === "missing").length} missing`);
  }

  const snack = {
    front: extractFront(makeOcr(["ips", "Potato Chips", "Snack"])),
    back: extractBack(makeOcr(fixtures[0].back)),
  };
  assert.equal(snack.front.brand.status, "missing", "A short fragment must not pass as a brand.");
  assert.equal(snack.back.nutrition.energy.value.amount, "500");
  assert.equal(snack.back.nutrition.energy.value.unit, "kcal");
  assert.equal(snack.back.nutrition.energy.value.servingBasis, "per 100 g");
  assert.equal(snack.back.nutrition.carbohydrates.value.amount, "65");
  assert.equal(snack.back.nutrition.energy.value.additionalValues[1].servingBasis, "% RDA");
  assert.equal(snack.back.allergensDetected.value[0], "milk, soy");
  assert.equal(snack.back.batch.value, "A123");
  assert.equal(snack.back.expiryDate.value, "6 months from manufacture");
  assert.equal(snack.back.address.value.includes("400001"), true);

  const bakery = extractBack(makeOcr(fixtures[2].back));
  assert.equal(bakery.allergensDetected.status, "missing", "ADDED is not an allergen.");
  assert.equal(bakery.fssai.status, "uncertain", "An incomplete licence number must be uncertain.");
  assert.equal(bakery.barcode.status, "uncertain", "A failed barcode checksum must be uncertain.");
  assert.equal(bakery.batch.status, "missing", "Unlabeled lowercase text must not be used as a batch token.");
  assert.equal(extractFront(makeOcr(["CEE sue +E) \\ = / bh)", "Potato Chips", "Snack"])).brand.status, "missing");
  assert.equal(extractFront(makeConfidentOcr(["ips", "Potato Chips", "Snack"])).brand.status, "missing", "A confident suffix fragment must not pass as a complete brand.");
  assert.equal(extractFront(makeConfidentOcr(["CrispWay", "Potato Chips", "Snack"])).brand.value, "CrispWay", "A complete brand line with word confidence should remain extractable.");
  const noisyFront = extractFront(makeConfidentOcr([
    "ips",
    "per Serve 19",
    "Potato Ch ips",
    "Snack",
    "Classic Salted",
    "Baked",
  ]));
  assert.equal(noisyFront.brand.status, "missing");
  assert.equal(noisyFront.productName.value, "Potato Chips");
  assert.notEqual(noisyFront.productName.value, "per Serve 19");
  assert.equal(noisyFront.category.value, "Snacks");
  assert.equal(noisyFront.productType.value, "Baked");
  assert.equal(noisyFront.variant.value, "Classic Salted");

  const splitNutrition = extractBack(makeOcr([
    "Nutrition Information",
    "Per 100 g | Per serve | % RDA",
    "Energy (kcal)",
    "500 150 25",
    "Protein (g)",
    "6.3 2.1 12",
    "Carbohydrates (g)",
    "53.0 18.0 20",
    "Total fat (g)",
    "13 3.9 10",
    "Trans fat (g)",
    "0.1 0 0",
    "Sodium (mg)",
    "400 120 6",
  ]));
  assert.deepEqual(
    ["energy", "protein", "carbohydrates", "totalFat", "transFat", "sodium"]
      .map((key) => splitNutrition.nutrition[key].value?.amount),
    ["500", "6.3", "53.0", "13", "0.1", "400"],
  );
  assert.equal(splitNutrition.nutrition.protein.value.unit, "g");
  assert.equal(splitNutrition.nutrition.sodium.value.unit, "mg");
  assert.equal(splitNutrition.nutrition.protein.value.additionalValues[1].servingBasis, "% RDA");

  const wrappedContacts = extractBack(makeOcr([
    "Manufactured by:",
    "Good Foods",
    "Limited",
    "Marketed by:",
    "Retail Distribution Ltd",
    "Address:",
    "2 Market Road",
    "Delhi 110001",
  ]));
  assert.equal(wrappedContacts.manufacturer.value, "Good Foods Limited");
  assert.equal(wrappedContacts.marketer.value, "Retail Distribution Ltd");
  assert.equal(wrappedContacts.address.value, "2 Market Road Delhi 110001");

  console.log(`TOTAL: ${totals.detected} detected, ${totals.uncertain} uncertain, ${totals.missing} missing`);
  console.log(`Passed ${fixtures.length} category fixtures and precision edge-case assertions.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) runFixtures();
