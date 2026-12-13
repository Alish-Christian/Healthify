/** Client-only OCR — lazy-loaded so Tesseract never bundles into the server graph. */
import type { PSM } from 'tesseract.js';

let workerPromise: Promise<import('tesseract.js').Worker> | null = null;

async function getWorker() {
  if (typeof window === 'undefined') {
    throw new Error('OCR is only available in the browser');
  }
  if (!workerPromise) {
    workerPromise = (async () => {
      const { createWorker } = await import('tesseract.js');
      return createWorker('eng');
    })();
  }
  return workerPromise;
}

export async function extractTextFromImage(imageSource: string | File): Promise<string> {
  const worker = await getWorker();
  await worker.setParameters({
    preserve_interword_spaces: '1',
    tessedit_pageseg_mode: '6' as PSM,
  });
  const { data } = await worker.recognize(imageSource);
  if (typeof data.confidence === 'number' && data.confidence < 35) {
    return '';
  }
  return data.text.trim();
}

export async function terminateOcrWorker() {
  if (workerPromise) {
    const worker = await workerPromise;
    await worker.terminate();
    workerPromise = null;
  }
}
