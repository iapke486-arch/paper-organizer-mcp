import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { scanFolder, movePaper } from "./fsOps.js";
import { readPdfText } from "./pdfText.js";

function toolResult(data: unknown) {
  return {
    content: [
      {
        type: "text" as const,
        text: JSON.stringify(data, null, 2),
      },
    ],
  };
}

function errorResult(err: unknown) {
  return {
    content: [
      {
        type: "text" as const,
        text: `오류: ${err instanceof Error ? err.message : String(err)}`,
      },
    ],
    isError: true as const,
  };
}

export function registerPaperOrganizerTools(server: McpServer): void {
  server.tool(
    "paper_scan_folder",
    "지정한 폴더에서 논문 PDF 파일 목록을 스캔합니다. 분류/이동 대상을 찾을 때 가장 먼저 호출하세요. 이미 다른 위치로 이동된 파일은 더 이상 이 폴더에 나타나지 않으므로, 처리 여부를 별도로 추적할 필요가 없습니다.",
    {
      folder: z.string().describe("스캔할 폴더의 절대 경로"),
      recursive: z
        .boolean()
        .optional()
        .describe("하위 폴더까지 재귀적으로 스캔할지 여부 (기본 true)"),
    },
    async ({ folder, recursive }) => {
      try {
        const files = scanFolder(folder, recursive ?? true);
        return toolResult({ count: files.length, files });
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  server.tool(
    "paper_read_text",
    "PDF 파일의 앞부분 페이지에서 텍스트와 메타데이터(Title/Author 등)를 추출합니다. 제목/저자/초록을 확인해 분류 카테고리를 판단하는 데 사용하세요. 분류 로직 자체는 제공하지 않으며, 반환된 텍스트를 바탕으로 호출자가 직접 판단해야 합니다.",
    {
      filePath: z.string().describe("텍스트를 추출할 PDF 파일의 절대 경로"),
      maxPages: z
        .number()
        .int()
        .min(1)
        .max(20)
        .optional()
        .describe("추출할 앞부분 페이지 수 (기본 3, 보통 제목/초록은 첫 1~2페이지에 있음)"),
      maxChars: z
        .number()
        .int()
        .min(200)
        .max(20000)
        .optional()
        .describe("반환할 텍스트의 최대 문자 수 (기본 6000)"),
    },
    async ({ filePath, maxPages, maxChars }) => {
      try {
        const result = await readPdfText(filePath, maxPages ?? 3, maxChars ?? 6000);
        return toolResult(result);
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  server.tool(
    "paper_move",
    "분류가 결정된 논문 PDF를 destRoot 아래 category 경로로 이동합니다. category는 'NLP/Sentiment-Analysis'처럼 '/'로 하위 폴더를 표현할 수 있으며, 존재하지 않는 폴더는 자동 생성됩니다. 대상 경로에 동일 이름의 파일이 이미 있으면 덮어쓰지 않고 오류를 반환하니, 필요하면 fileName으로 새 이름을 지정하세요.",
    {
      filePath: z.string().describe("이동할 PDF 파일의 절대 경로 (paper_scan_folder 결과의 path)"),
      destRoot: z.string().describe("분류된 논문을 저장할 루트 폴더의 절대 경로"),
      category: z
        .string()
        .describe("destRoot 기준 하위 분류 경로. 예: 'NLP', 'CV/Object-Detection' 등 자유롭게 지정"),
      fileName: z
        .string()
        .optional()
        .describe("저장할 파일명을 바꾸고 싶을 때만 지정 (생략 시 원본 파일명 유지)"),
    },
    async ({ filePath, destRoot, category, fileName }) => {
      try {
        const finalPath = movePaper(filePath, destRoot, category, fileName);
        return toolResult({ movedTo: finalPath });
      } catch (err) {
        return errorResult(err);
      }
    }
  );
}
