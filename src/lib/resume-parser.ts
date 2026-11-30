import mammoth from "mammoth";
import { extractText } from "unpdf";

const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

export interface ExtractedResumeFile {
  fileName: string;
  fileType: "pdf" | "docx";
  fileSize: number;
  rawText: string;
}

function normalizeExtractedText(input: string): string {
  return input
    .replace(/\r\n/g, "\n")
    .replace(/\u0000/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export async function extractResumeTextFromFile(
  file: File
): Promise<ExtractedResumeFile> {
  if (!file || file.size === 0) {
    throw new Error("Uploaded file is empty.");
  }

  if (file.size > MAX_FILE_BYTES) {
    throw new Error("Resume file exceeds the 5 MB limit.");
  }

  const lowerName = file.name.toLowerCase();
  const isPdf =
    lowerName.endsWith(".pdf") || file.type === "application/pdf";
  const isDocx =
    lowerName.endsWith(".docx") ||
    file.type ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

  if (!isPdf && !isDocx) {
    throw new Error("Unsupported file format. Please upload a PDF or DOCX resume.");
  }

  const arrayBuffer = await file.arrayBuffer();

  if (isPdf) {
    const result = await extractText(new Uint8Array(arrayBuffer), {
      mergePages: true,
    });
    const text = normalizeExtractedText(result.text || "");
    if (text.length < 40) {
      throw new Error(
        "Could not extract readable text from this PDF. If it is a scanned image PDF, export it as a text-based PDF or DOCX and upload again."
      );
    }

    return {
      fileName: file.name,
      fileType: "pdf",
      fileSize: file.size,
      rawText: text,
    };
  }

  const buffer = Buffer.from(arrayBuffer);
  const docxResult = await mammoth.extractRawText({ buffer });
  const text = normalizeExtractedText(docxResult.value || "");

  if (text.length < 40) {
    throw new Error(
      "Could not extract readable text from this DOCX file. Make sure the resume content is not embedded inside images."
    );
  }

  return {
    fileName: file.name,
    fileType: "docx",
    fileSize: file.size,
    rawText: text,
  };
}
