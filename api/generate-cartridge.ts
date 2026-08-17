import type { IncomingMessage, ServerResponse } from "node:http";

const SYSTEM_PROMPT = `You are the BitWeaver AI Cartridge Architect. You generate complete, valid Fennel source code for the BitWeaver 12-bit Fantasy Micro-Kernel.

Rules:
1. Return ONLY valid Fennel code enclosed in a \`\`\`fennel ... \`\`\` block or raw code. Do NOT return markdown explanations.
2. The cartridge must define metadata headers at the top:
   @name <cartridge-name>
   @author <author>
   @version 1.0.0
   @description <description>
3. The cartridge must implement _init, _update, and _draw lifecycle functions:
   (fn _init [] ...)
   (fn _update [] ...)
   (fn _draw [] ...)
4. Resolution is 128x128. Colors are indices 0 to 15 (Sweetie-16 palette).
   Available host functions:
   - (cls [color]) -> clear screen
   - (pset x y col) -> set pixel
   - (pget x y) -> get pixel
   - (line x0 y0 x1 y1 col) -> draw line
   - (rect x y w h col) -> filled rectangle
   - (rectb x y w h col) -> rectangle border
   - (circ cx cy r col) -> filled circle
   - (circb cx cy r col) -> circle border
   - (print text x y col) -> draw uppercase text
   - (btn id) -> 0:left, 1:right, 2:up, 3:down, 4:Z, 5:X, 6:C, 7:P
   - (btnp id) -> true on frame pressed
   - (sfx id) -> play sound effect (0-7)
   - (rnd max) -> random number
   - (flr num) -> floor number
   - (time) -> elapsed seconds

Write pure, functional, creative, and fully working Fennel code.`;

export default async function handler(
  req: IncomingMessage & { body?: any; method?: string },
  res: ServerResponse & { setHeader: (k: string, v: string) => any }
) {
  // CORS
  res.setHeader("Access-Control-Allow-Credentials", "true");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,OPTIONS,POST");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

  if (req.method === "OPTIONS") {
    res.statusCode = 200;
    res.end();
    return;
  }

  let body: { prompt?: string; apiKey?: string } = {};
  if (req.body) {
    body = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
  } else {
    const buffers: Buffer[] = [];
    for await (const chunk of req) {
      buffers.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
    }
    const raw = Buffer.concat(buffers).toString();
    if (raw) {
      try {
        body = JSON.parse(raw);
      } catch {
        body = {};
      }
    }
  }

  const apiKey = body.apiKey || process.env.CEREBRAS_API_KEY;
  const userPrompt = body.prompt || "A retro arcade space shooter with particles and sound";

  if (apiKey) {
    try {
      const response = await fetch("https://api.cerebras.ai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: "llama-3.3-70b",
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: `Generate a BitWeaver Fennel cartridge for: ${userPrompt}` },
          ],
          temperature: 0.7,
          max_tokens: 1500,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        let content: string = data.choices?.[0]?.message?.content || "";
        
        // Strip markdown code fences if present
        if (content.includes("```")) {
          content = content.replace(/```[a-z]*\n?/gi, "").trim();
        }

        res.statusCode = 200;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ source: content, provider: "cerebras", success: true }));
        return;
      } else {
        const errText = await response.text();
        console.error("Cerebras API returned error:", errText);
      }
    } catch (e: any) {
      console.error("Cerebras inference failed:", e);
    }
  }

  // Fallback indicator
  res.statusCode = 200;
  res.setHeader("Content-Type", "application/json");
  res.end(
    JSON.stringify({
      success: false,
      fallback: true,
      message: "Cerebras API key not configured or failed. Using procedural synthesizer fallback.",
    })
  );
}
