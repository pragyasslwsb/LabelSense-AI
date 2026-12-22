const Tesseract = require("tesseract.js");
const img = process.argv[2];
Tesseract.recognize(img, "eng").then(({ data }) => {
  console.log("=== RAW TEXT ===");
  console.log(data.text);
});
