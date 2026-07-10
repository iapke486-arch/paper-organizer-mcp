import fs from "node:fs";
import path from "node:path";

export interface ScannedPdf {
  path: string;
  fileName: string;
  sizeBytes: number;
  modifiedAt: string;
}

export function scanFolder(folder: string, recursive: boolean): ScannedPdf[] {
  const root = path.resolve(folder);
  const stat = fs.statSync(root); // throws ENOENT if missing
  if (!stat.isDirectory()) {
    throw new Error(`폴더가 아닙니다: ${root}`);
  }

  const results: ScannedPdf[] = [];

  function walk(dir: string) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (recursive) walk(fullPath);
        continue;
      }
      if (entry.isFile() && entry.name.toLowerCase().endsWith(".pdf")) {
        const s = fs.statSync(fullPath);
        results.push({
          path: fullPath,
          fileName: entry.name,
          sizeBytes: s.size,
          modifiedAt: s.mtime.toISOString(),
        });
      }
    }
  }

  walk(root);
  return results;
}

function sanitizeCategory(category: string): string[] {
  return category
    .split(/[\\/]+/)
    .map((seg) => seg.trim())
    .filter((seg) => seg.length > 0 && seg !== "." && seg !== "..");
}

export function movePaper(
  filePath: string,
  destRoot: string,
  category: string,
  fileName?: string
): string {
  const src = path.resolve(filePath);
  const srcStat = fs.statSync(src); // throws ENOENT if missing
  if (!srcStat.isFile()) {
    throw new Error(`파일이 아닙니다: ${src}`);
  }

  const root = path.resolve(destRoot);
  const segments = sanitizeCategory(category);
  const destDir = path.join(root, ...segments);

  const resolvedDestDir = path.resolve(destDir);
  if (resolvedDestDir !== root && !resolvedDestDir.startsWith(root + path.sep)) {
    throw new Error(`분류 경로가 destRoot 밖을 가리킵니다: ${category}`);
  }

  fs.mkdirSync(resolvedDestDir, { recursive: true });

  const targetName = fileName?.trim() || path.basename(src);
  const finalPath = path.join(resolvedDestDir, targetName);

  if (fs.existsSync(finalPath)) {
    throw new Error(
      `대상 경로에 동일한 파일이 이미 있습니다: ${finalPath} (fileName 파라미터로 다른 이름을 지정하세요)`
    );
  }

  try {
    fs.renameSync(src, finalPath);
  } catch (err: any) {
    if (err?.code === "EXDEV") {
      fs.copyFileSync(src, finalPath);
      fs.unlinkSync(src);
    } else {
      throw err;
    }
  }

  return finalPath;
}
