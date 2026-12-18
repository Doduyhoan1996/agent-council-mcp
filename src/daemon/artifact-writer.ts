import fs from "node:fs";
import path from "node:path";

export class ArtifactWriter {
  static getSessionDir(projectRoot: string, sessionId: string): string {
    return path.join(projectRoot, ".agent-council", "runs", sessionId);
  }

  static ensureSessionDir(projectRoot: string, sessionId: string, autoIgnore = true): string {
    const dir = this.getSessionDir(projectRoot, sessionId);
    fs.mkdirSync(dir, { recursive: true });

    if (autoIgnore) {
      const gitignorePath = path.join(projectRoot, ".gitignore");
      if (fs.existsSync(gitignorePath)) {
        const content = fs.readFileSync(gitignorePath, "utf-8");
        if (!content.includes(".agent-council/runs/")) {
          const prefix = content.endsWith("\n") ? "" : "\n";
          fs.appendFileSync(gitignorePath, `${prefix}.agent-council/runs/\n`, "utf-8");
        }
      }
    }
    return dir;
  }

  static writeFile(sessionDir: string, filename: string, content: string): string {
    fs.mkdirSync(sessionDir, { recursive: true });
    const fullPath = path.join(sessionDir, filename);
    fs.writeFileSync(fullPath, content, "utf-8");
    return fullPath;
  }

  static nextSequencePrefix(sessionDir: string): string {
    if (!fs.existsSync(sessionDir)) return "01";
    const files = fs.readdirSync(sessionDir).filter((f) => /^\d{2}-/.test(f));
    const maxNum = files.reduce((max, f) => Math.max(max, parseInt(f.slice(0, 2), 10) || 0), 0);
    return String(maxNum + 1).padStart(2, "0");
  }
}
