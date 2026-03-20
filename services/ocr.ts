
// Tesseract.js is loaded from the CDN in index.html
declare var Tesseract: any;

export const performOCR = async (imageSrc: string): Promise<string> => {
  if (typeof Tesseract === 'undefined') {
    throw new Error("OCR Engine not loaded");
  }

  const worker = await Tesseract.createWorker('eng');
  const ret = await worker.recognize(imageSrc);
  await worker.terminate();
  return ret.data.text;
};

export const fileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = error => reject(error);
  });
};
