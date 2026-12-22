import express from "express";
import dotenv from "dotenv";
import { GoogleGenAI } from "@google/genai";

dotenv.config();

const app = express();
app.use(express.json({ limit: "2mb" }));

const PORT = process.env.PORT || 3001;

if (!process.env.GEMINI_API_KEY) {
  console.error("GEMINI_API_KEY missing in root .env");
  process.exit(1);
}

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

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

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: prompt
    });

    res.json({ answer: response.text || "I couldn't generate an answer. Please try again." });
  } catch (error) {
    console.error("Chat API error:", error.message);
    res.status(500).json({ error: "Assistant request failed. Please try again." });
  }
});

app.listen(PORT, () => {
  console.log(`LabelSense backend running at http://localhost:${PORT}`);
});