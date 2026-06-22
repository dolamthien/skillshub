import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

// Initialize Gemini
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    }
  }
});

app.post("/api/profile/insights", async (req, res) => {
  try {
    const { performanceData, language } = req.body;
    
    const prompt = `
      You are a professional talent development consultant. 
      Analyze the following employee test performance data and provide a concise professional insight report in ${language === 'vi' ? 'Vietnamese' : 'English'}.
      
      Performance Data:
      ${JSON.stringify(performanceData, null, 2)}
      
      The report should include:
      1. Overall assessment (1-2 sentences).
      2. Key strengths identified from the skills.
      3. Areas that need improvement.
      4. A specific recommendation for their career development path.
      
      Format the output as clear Markdown (concise, professional).
    `;

    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
    });

    res.json({ text: response.text });
  } catch (error: any) {
    console.error("Gemini Error:", error);
    res.status(500).json({ error: error.message || "Failed to generate insights" });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
