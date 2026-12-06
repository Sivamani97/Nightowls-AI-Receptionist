import path from "node:path";
import mammoth from "mammoth";
import { PDFParse } from "pdf-parse";
import { HttpError } from "../../utils/httpError.js";

const TEXT_EXTENSIONS = new Set([".txt", ".md", ".markdown", ".csv", ".json"]);

export const SUPPORTED_IMPORT_EXTENSIONS = [
  ".pdf",
  ".docx",
  ".txt",
  ".csv",
  ".json",
  ".md",
  ".markdown",
];

export async function extractTextFromUploadedFile(file) {
  if (!file || !file.buffer) {
    throw new HttpError(400, "VALIDATION_ERROR", "No file uploaded.");
  }

  const ext = path.extname(file.originalname || "").toLowerCase();
  if (!SUPPORTED_IMPORT_EXTENSIONS.includes(ext)) {
    throw new HttpError(
      400,
      "UNSUPPORTED_FILE_TYPE",
      `Unsupported file format "${ext || "unknown"}". Supported formats: PDF, DOCX, TXT, CSV, JSON, MD.`
    );
  }

  let text = "";

  if (ext === ".pdf") {
    const parser = new PDFParse({ data: file.buffer });
    try {
      const result = await parser.getText();
      text = result?.text || "";
    } finally {
      await parser.destroy();
    }
  } else if (ext === ".docx") {
    const result = await mammoth.extractRawText({ buffer: file.buffer });
    text = result?.value || "";
  } else if (TEXT_EXTENSIONS.has(ext)) {
    text = file.buffer.toString("utf8");
    if (ext === ".json") {
      try {
        text = JSON.stringify(JSON.parse(text), null, 2);
      } catch {
        // Keep raw UTF-8 text if JSON has minor formatting issues; AI parser can still read it.
      }
    }
  }

  const normalized = text.replace(/\r\n/g, "\n").trim();
  if (!normalized) {
    throw new HttpError(
      400,
      "EMPTY_DOCUMENT",
      "The uploaded file contains no readable text."
    );
  }

  return normalized;
}
