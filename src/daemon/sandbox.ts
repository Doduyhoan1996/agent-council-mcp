import fs from "node:fs";
import path from "node:path";
import { minimatch } from "minimatch";
import { SpecialistConfig } from "../types/config.js";

export class SandboxGuard {
  private filesRead = 0;
  private bytesRead = 0;
  private rootResolved: string;

  constructor(
    private projectRoot: string,
    private blockedPaths: string[],
    private specialist: SpecialistConfig
  ) {
    this.rootResolved = path.resolve(projectRoot);
  }

  private validatePath(relativePath: string): { absPath: string; relNormalized: string } {
    const absPath = path.resolve(this.rootResolved, relativePath);
    if (absPath !== this.rootResolved && !absPath.startsWith(this.rootResolved + path.sep)) {
      throw new Error(`Sandbox violation: path escapes project root (${relativePath})`);
    }

    const relNormalized = path.relative(this.rootResolved, absPath).split(path.sep).join("/");
    for (const pattern of this.blockedPaths) {
      if (minimatch(relNormalized, pattern, { dot: true })) {
        throw new Error(`Sandbox violation: path is blocked by policy (${relNormalized})`);
      }
    }

    return { absPath, relNormalized };
  }

  readFile(relativePath: string, startLine?: number, endLine?: number): string {
    if (this.filesRead >= this.specialist.sandbox.maxFilesPerTask) {
      throw new Error(`Sandbox quota exceeded: maxFilesPerTask (${this.specialist.sandbox.maxFilesPerTask})`);
    }

    const { absPath, relNormalized } = this.validatePath(relativePath);
    const allowedExt = this.specialist.sandbox.allowedExtensions;
    if (!allowedExt.includes("*")) {
      const ext = path.extname(absPath);
      if (!allowedExt.includes(ext)) {
        throw new Error(`Sandbox violation: extension '${ext}' is not allowed for ${this.specialist.id}`);
      }
    }

    if (!fs.existsSync(absPath) || !fs.statSync(absPath).isFile()) {
      throw new Error(`File not found: ${relNormalized}`);
    }

    const content = fs.readFileSync(absPath, "utf-8");
    const lines = content.split(/\r?\n/);
    const sliceStart = startLine ? Math.max(0, startLine - 1) : 0;
    const sliceEnd = endLine ? Math.min(lines.length, endLine) : lines.length;
    const result = lines.slice(sliceStart, sliceEnd).join("\n");

    const byteLen = Buffer.byteLength(result, "utf-8");
    if (this.bytesRead + byteLen > this.specialist.sandbox.maxTotalBytes) {
      throw new Error(`Sandbox quota exceeded: maxTotalBytes (${this.specialist.sandbox.maxTotalBytes})`);
    }

    this.filesRead += 1;
    this.bytesRead += byteLen;
    return result;
  }

  listDirectory(subDirectory = "."): string[] {
    const { absPath } = this.validatePath(subDirectory);
    if (!fs.existsSync(absPath) || !fs.statSync(absPath).isDirectory()) {
      throw new Error(`Directory not found: ${subDirectory}`);
    }

    return fs
      .readdirSync(absPath, { withFileTypes: true })
      .filter((entry) => {
        const rel = path.relative(this.rootResolved, path.join(absPath, entry.name)).split(path.sep).join("/");
        return !this.blockedPaths.some((p) => minimatch(rel, p, { dot: true }));
      })
      .map((entry) => (entry.isDirectory() ? `${entry.name}/` : entry.name));
  }

  grepFiles(pattern: string, subDirectory = "."): string[] {
    const { absPath } = this.validatePath(subDirectory);
    const regex = new RegExp(pattern, "i");
    const matches: string[] = [];

    const walk = (dir: string): void => {
      if (matches.length >= 50) return;
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        const rel = path.relative(this.rootResolved, full).split(path.sep).join("/");
        if (this.blockedPaths.some((p) => minimatch(rel, p, { dot: true }))) continue;

        if (entry.isDirectory()) {
          walk(full);
        } else if (entry.isFile()) {
          const stat = fs.statSync(full);
          if (stat.size > 512 * 1024) continue;
          const lines = fs.readFileSync(full, "utf-8").split(/\r?\n/);
          for (let i = 0; i < lines.length; i++) {
            if (regex.test(lines[i])) {
              matches.push(`${rel}:${i + 1}: ${lines[i].trim().slice(0, 160)}`);
              if (matches.length >= 50) return;
            }
          }
        }
      }
    };

    walk(absPath);
    return matches;
  }
}
