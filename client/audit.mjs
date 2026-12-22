import fs from "node:fs";

const files = [
  "src/lib/field.js",
  "src/lib/extractorUtils.js",
  "src/lib/frontExtractor.js",
  "src/lib/backExtractor.js",
  "src/lib/validators.js",
  "src/lib/ocr.js",
  "src/pages/Dashboard.jsx",
  "src/pages/OCRAnalyzer.jsx",
  "src/App.jsx"
];

for (const file of files) {
  console.log("\n\n========== " + file + " ==========\n");
  if (fs.existsSync(file)) {
    console.log(fs.readFileSync(file, "utf8"));
  } else {
    console.log("FILE MISSING");
  }
}
