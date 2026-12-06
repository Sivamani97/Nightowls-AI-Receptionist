import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { SarvamAIClient } from "sarvamai";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../.env"), quiet: true });
dotenv.config({ path: path.resolve(__dirname, "../../.env"), quiet: true });

const apiKey = process.env.SARVAM_API_KEY?.trim();
if (!apiKey) {
  console.error(
    "Missing SARVAM_API_KEY. Paste your Sarvam API key into backend/.env and try again."
  );
  process.exit(1);
}

const client = new SarvamAIClient({
  apiSubscriptionKey: apiKey,
});

const response = await client.chat.completions({
  model: "sarvam-105b-conversations",
  messages: [
    {
      role: "user",
      content: "Hello! Reply in one short sentence confirming you are working.",
    },
  ],
});

console.log(response.choices[0].message.content);
