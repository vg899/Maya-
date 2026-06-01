import express from "express";
import path from "path";
import fs from "fs";
import { GoogleGenAI, Type } from "@google/genai";

const app = express();
const PORT = 3000;

app.use(express.json());

// Initialize Gemini SDK with telemetry headers
const gApiKey = process.env.GEMINI_API_KEY || "";
const ai = new GoogleGenAI({
  apiKey: gApiKey,
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    }
  }
});

// Serve Firebase Config dynamically to avoid exposing secrets
app.get("/api/firebase-config", (req, res) => {
  try {
    const configPath = path.join(process.cwd(), "firebase-applet-config.json");
    if (fs.existsSync(configPath)) {
      const config = JSON.parse(fs.readFileSync(configPath, "utf-8"));
      // Send necessary browser client parameters safely
      res.json({
        apiKey: config.apiKey,
        authDomain: config.authDomain,
        projectId: config.projectId,
        firestoreDatabaseId: config.firestoreDatabaseId,
        appId: config.appId,
        storageBucket: config.storageBucket,
        messagingSenderId: config.messagingSenderId
      });
    } else {
      res.status(404).json({ error: "Firebase applet configuration not found." });
    }
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// 1. AI-DOS Command Engine endpoint
app.post("/api/ai/command", async (req, res) => {
  try {
    const { prompt, language, userPreferences, deviceState } = req.body;
    if (!prompt) {
      return res.status(400).json({ error: "Command prompt is required" });
    }

    const systemInstruction = `You are the core AI kernel processor of AI-DOS (Artificial Intelligence Device Operating System).
Your task is to analyze the user's voice/text command, classify its intent within Android OS constraints, and generate a system response.
Classify incoming commands into exactly one of these intents: "Open App", "Search", "Reminder", "Automation", "Communication".
Evaluate against user system state: ${JSON.stringify(deviceState || {})}
And user preferences: ${JSON.stringify(userPreferences || {})}
Language targeting requested: ${language || "English"}. If Hindi is requested, output Hindi answers using Devanagari script, but keep intent names and code outputs in standard English.
Always respond in valid structured JSON containing:
1. "response" (string, the natural vocal answer to say or display)
2. "intent" (string, "Open App" | "Search" | "Reminder" | "Automation" | "Communication")
3. "intentTarget" (string, the app name, contact name, search query, or rule threshold)
4. "actionSuggestion" (string, description of device action simulator, e.g. "Enabling battery-saving mode")
5. "recommendations" (array of strings, next high-level suggestions)
Keep responses concise, modern, and styled as a high-fidelity OS component.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        systemInstruction,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            response: { type: Type.STRING },
            intent: { type: Type.STRING },
            intentTarget: { type: Type.STRING },
            actionSuggestion: { type: Type.STRING },
            recommendations: {
              type: Type.ARRAY,
              items: { type: Type.STRING }
            }
          },
          required: ["response", "intent", "intentTarget", "actionSuggestion", "recommendations"]
        }
      }
    });

    res.json(JSON.parse(response.text || "{}"));
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// 2. Screen Intelligence OCR & Context Analyzer endpoint
app.post("/api/ai/ocr", async (req, res) => {
  try {
    const { screenName, elements } = req.body;
    if (!elements) {
      return res.status(400).json({ error: "Screen elements data is required" });
    }

    const prompt = `Analyze this active layout screen of an Android device named "${screenName || "Home Panel"}":
Elements rendered: ${JSON.stringify(elements)}
Identify PII risks, suggest productivity automated triggers, and return OCR/Context detection.
Output in valid JSON:
1. "summary" (string, overall summary of the screen contents)
2. "detectedPii" (array of strings, e.g. emails, locations, phone numbers found)
3. "actionableItems" (array of objects with "label", "action", "confidence")
4. "automationSuggestion" (string, proactive command suggestion, e.g. "Auto-copy verification code")`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: { type: Type.STRING },
            detectedPii: {
              type: Type.ARRAY,
              items: { type: Type.STRING }
            },
            actionableItems: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  label: { type: Type.STRING },
                  action: { type: Type.STRING },
                  confidence: { type: Type.NUMBER }
                },
                required: ["label", "action", "confidence"]
              }
            },
            automationSuggestion: { type: Type.STRING }
          },
          required: ["summary", "detectedPii", "actionableItems", "automationSuggestion"]
        }
      }
    });

    res.json(JSON.parse(response.text || "{}"));
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// 3. Automated Proactive Recommender endpoint
app.post("/api/ai/recommend", async (req, res) => {
  try {
    const { appUsageHistory, commandsHistory } = req.body;

    const systemInstruction = `Suggest exactly 3 highly customized automation trigger suggestions based on the user's Android app habits.
Ensure the rules follow Android permission bounds. Format as standard 'IF [condition] THEN [action]' loops.
Output JSON schema:
1. "suggestions" (array of objects with "title", "triggerType", "triggerCondition", "actionTarget", "benefit")`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: `Usage History: ${JSON.stringify(appUsageHistory || [])}, Logs: ${JSON.stringify(commandsHistory || [])}`,
      config: {
        systemInstruction,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            suggestions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  triggerType: { type: Type.STRING },
                  triggerCondition: { type: Type.STRING },
                  actionTarget: { type: Type.STRING },
                  benefit: { type: Type.STRING }
                },
                required: ["title", "triggerType", "triggerCondition", "actionTarget", "benefit"]
              }
            }
          },
          required: ["suggestions"]
        }
      }
    });

    res.json(JSON.parse(response.text || "{}"));
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Static files routing strategy
const publicPath = path.join(process.cwd(), "public");

// Handle root redirects to user.html
app.get("/", (req, res) => {
  res.sendFile(path.join(publicPath, "user.html"));
});

// Route for admin mapping
app.get("/admin", (req, res) => {
  res.sendFile(path.join(publicPath, "admin.html"));
});

// Handle development vs production statics
if (process.env.NODE_ENV !== "production") {
  // Integrate Express paths for statics in development
  app.use(express.static(publicPath));
} else {
  const distPath = path.join(process.cwd(), "dist");
  app.use(express.static(distPath));
  app.get("*", (req, res, next) => {
    // If resource not found, send user.html
    const file = path.join(distPath, "user.html");
    if (fs.existsSync(file)) {
      res.sendFile(file);
    } else {
      next();
    }
  });
}

app.listen(PORT, "0.0.0.0", () => {
  console.log(`AI-DOS Node kernel environment running on http://0.0.0.0:${PORT}`);
});
