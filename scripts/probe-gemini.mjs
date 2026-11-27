import { GoogleGenAI } from "@google/genai";
import "dotenv/config";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const candidates = ["gemini-flash-latest", "gemini-2.5-flash", "gemini-3.5-flash", "gemini-3.6-flash", "gemini-3.7-flash", "gemini-3.8-flash", "gemini-3-flash-preview"];

for (const model of candidates) {
  try {
    const stream = await ai.models.generateContentStream({
      model,
      contents: "Reply with the single word OK.",
      config: { maxOutputTokens: 24, temperature: 0 },
    });
    let text = "";
    for await (const chunk of stream) text += chunk.text ?? "";
    console.log(`${model} -> OK  "${text.trim().slice(0, 40)}"`);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.log(`${model} -> FAIL ${message.replace(/\s+/g, " ").slice(0, 160)}`);
  }
}
