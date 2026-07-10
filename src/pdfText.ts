import fs from "node:fs";
// @ts-ignore - pdf-parse has no ESM-friendly type entry for this import path
import pdfParse from "pdf-parse";

export interface PdfTextResult {
  numPages: number;
  info: Record<string, unknown>;
  text: string;
  truncated: boolean;
}

export async function readPdfText(
  filePath: string,
  maxPages: number,
  maxChars: number
): Promise<PdfTextResult> {
  const buffer = fs.readFileSync(filePath);
  const data = await pdfParse(buffer, { max: maxPages });

  const truncated = data.text.length > maxChars;
  return {
    numPages: data.numpages,
    info: data.info ?? {},
    text: data.text.slice(0, maxChars).trim(),
    truncated,
  };
}
