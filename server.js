import express from "express";
import dotenv from "dotenv";
import { GoogleGenAI } from "@google/genai";

dotenv.config();

const app = express();
app.use(express.json({ limit: "15mb" }));

const PORT = process.env.PORT || 3001;

if (!process.env.GEMINI_API_KEY) {
  console.error("GEMINI_API_KEY missing in root .env");
  process.exit(1);
}

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
async function generateWithRetry(request, maxAttempts = 3) {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await ai.models.generateContent(request);
    } catch (error) {
      const status = Number(error.status ?? error.code);
      const message = String(error.message ?? "");

      const retryable =
        [429, 500, 502, 503, 504].includes(status) ||
        /UNAVAILABLE|overloaded|high demand|temporarily/i.test(message);

      if (!retryable || attempt === maxAttempts) {
        throw error;
      }

      const delay = 1000 * (2 ** (attempt - 1));
      console.log(`Gemini temporary error. Retry ${attempt + 1}/${maxAttempts} in ${delay}ms`);

      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
}


app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "LabelSense AI assistant" });
});

app.post("/api/chat", async (req, res) => {
  try {
    const { message, product, history = [] } = req.body ?? {};

    if (typeof message !== "string" || !message.trim()) {
      return res.status(400).json({ error: "Please enter a question." });
    }

    const safeHistory = Array.isArray(history)
      ? history.slice(-8).map(item => ({
          role: item.role === "assistant" ? "model" : "user",
          text: String(item.text ?? "").slice(0, 1500)
        }))
      : [];

    const productContext = product
      ? JSON.stringify(product).slice(0, 12000)
      : "No scanned product data is available.";

    const prompt = `
You are LabelSense AI, a helpful food-label information assistant.
Answer in the same language as the user. Use simple, clear explanations.

SCANNED PRODUCT DATA:
${productContext}

Rules:
- Use scanned label data when answering questions about this product.
- Clearly say when a value is missing or not detected. Never invent label values.
- Explain ingredients, nutrition, serving sizes and label terms in plain language.
- You may answer general food questions when no product data is relevant.
- For allergies, never guarantee that a product is safe. OCR can miss information.
  Tell users with serious allergies to verify the complete physical packaging and
  cross-contact warnings with a parent/guardian or qualified healthcare professional.
- For diabetes, blood pressure or other health conditions, provide general
  educational information only. Do not diagnose, prescribe, or give personal
  medical clearance. Suggest discussing individual dietary needs with a clinician.
- Be concise, friendly and practical.

Recent conversation:
${safeHistory.map(x => `${x.role}: ${x.text}`).join("\n")}

User question: ${message.trim()}
`;

    const response = await generateWithRetry({
      model: "gemini-3.5-flash-lite",
      contents: prompt
    });

    res.json({ answer: response.text || "I couldn't generate an answer. Please try again." });
  } catch (error) {
    console.error("Chat API error:", error.message);
    res.status(500).json({ error: "Assistant request failed. Please try again." });
  }
});


app.post("/api/analyze-label", async (req, res) => {
  try {
    const { front, back } = req.body ?? {};

    if (!front && !back) {
      return res.status(400).json({ error: "Upload at least one label image." });
    }

    const parts = [{
      text: `You are a packaged food label OCR extractor. Read ALL visible text carefully from the provided front and/or back package images.
Separate side-by-side columns properly (do NOT mix Ingredients with Manufacturer or Nutrition).
Preserve exact decimal points (e.g. 6.3 g, not 63 g).
Return ONLY valid JSON with these exact keys (use "Not Detected" if not visible):
{
  "productName": "", "brandName": "", "netWeight": "", "servingSize": "",
  "vegNonVeg": "", "claims": "", "mrp": "", "batchNo": "",
  "mfgDate": "", "expiryDate": "", "fssai": "", "energy": "",
  "protein": "", "carbohydrates": "", "totalSugar": "", "addedSugar": "",
  "dietaryFiber": "", "totalFat": "", "saturatedFat": "", "transFat": "",
  "cholesterol": "", "sodium": "", "allergens": "", "ingredients": "",
  "manufacturer": "", "customerCare": "", "storage": ""
}`
    }];

    for (const image of [front, back]) {
      if (!image) continue;

      if (
        typeof image.data !== "string" ||
        !image.data ||
        !image.mimeType?.startsWith("image/")
      ) {
        return res.status(400).json({ error: "Invalid image data." });
      }

      parts.push({
        inlineData: {
          data: image.data,
          mimeType: image.mimeType
        }
      });
    }

    const response = await generateWithRetry({
      model: "gemini-3.5-flash-lite",
      contents: [{ role: "user", parts }],
      config: { responseMimeType: "application/json" }
    });

    const parsed = JSON.parse(response.text);

    res.json({ data: parsed });
  } catch (error) {
    console.error("Label OCR API error:", error.message);
    res.status(500).json({ error: "Label extraction failed. Please try again." });
  }
});

app.listen(PORT, () => {
  console.log(`LabelSense backend running at http://localhost:${PORT}`);
});
