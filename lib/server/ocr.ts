import "server-only";
import { createWorker, type Worker } from "tesseract.js";

/**
 * Reads text from a screenshot with Tesseract (runs on the server, no external service).
 * Returns null when OCR cannot run, so the result is sent to manual review instead of failing.
 */
let worker: Promise<Worker> | null = null;

function getWorker() {
  if (!worker) {
    worker = createWorker("eng").catch((error) => {
      worker = null; // try again next time
      throw error;
    });
  }
  return worker;
}

export async function recognizeText(bytes: Uint8Array): Promise<{ text: string; confidence: number } | null> {
  try {
    const engine = await getWorker();
    const { data } = await engine.recognize(Buffer.from(bytes));
    return { text: data.text ?? "", confidence: Math.round(data.confidence ?? 0) };
  } catch (error) {
    console.error("OCR unavailable", error);
    return null;
  }
}
