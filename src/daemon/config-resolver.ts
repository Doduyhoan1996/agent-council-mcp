import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import dotenv from "dotenv";
import { CouncilConfig, CouncilConfigSchema, SpecialistConfig } from "../types/config.js";

export const GLOBAL_DIR = path.join(os.homedir(), ".agent-council");
export const GLOBAL_CONFIG_PATH = path.join(GLOBAL_DIR, "agents.json");
export const GLOBAL_ENV_PATH = path.join(GLOBAL_DIR, ".env");
export const STATE_DIR = path.join(GLOBAL_DIR, "state");
export const LOGS_DIR = path.join(GLOBAL_DIR, "logs");

const DEFAULT_CONFIG: CouncilConfig = {
  version: "1.0",
  hubSettings: {
    daemonPort: 49152,
    maxConcurrentWorkers: 3,
    maxCritiqueRounds: 3,
    taskTimeoutSeconds: 420,
    enableDesktopNotification: true,
    autoIgnoreRunsDir: true,
    globalBlockedPaths: [
      "**/.env*",
      "**/*.pem",
      "**/*.key",
      "**/.git/**",
      "**/node_modules/**",
      "**/vendor/**",
    ],
  },
  specialists: [
    {
      id: "architect",
      enabled: true,
      name: "System Architect",
      role: "Designs module architecture, database schemas, and evaluates system-wide impact.",
      provider: {
        protocol: "openai-compatible",
        baseUrl: "http://localhost:11434/v1",
        apiKey: "ollama",
        model: "qwen2.5-coder:32b",
        temperature: 0.2,
        maxTokens: 16384,
        timeoutSeconds: 300,
      },
      sandbox: {
        mode: "read-only",
        allowedExtensions: [".ts", ".js", ".vue", ".php", ".sql", ".json", ".yaml", ".md"],
        maxFilesPerTask: 60,
        maxTotalBytes: 1048576,
      },
      systemPrompt:
        "You are a Principal Software Architect operating in read-only mode. Provide structured options, affected files, pros/cons, and risks. When receiving manager critiques, address every point directly and produce an improved revision.",
    },
  ],
};

export function ensureGlobalDirectories(): void {
  for (const dir of [GLOBAL_DIR, STATE_DIR, LOGS_DIR]) {
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  }
  if (!fs.existsSync(GLOBAL_CONFIG_PATH)) {
    fs.writeFileSync(GLOBAL_CONFIG_PATH, JSON.stringify(DEFAULT_CONFIG, null, 2), "utf-8");
  }
}

function interpolateEnv(value: string, envMap: Record<string, string | undefined>): string {
  return value.replace(/\$\{([^}]+)\}/g, (_, key: string) => envMap[key] ?? process.env[key] ?? "");
}

function readJsonFile(filePath: string): Partial<CouncilConfig> | null {
  if (!fs.existsSync(filePath)) return null;
  const raw = fs.readFileSync(filePath, "utf-8");
  return JSON.parse(raw) as Partial<CouncilConfig>;
}

export function resolveConfig(projectRoot?: string): CouncilConfig {
  ensureGlobalDirectories();
  const envVars: Record<string, string | undefined> = { ...process.env };
  if (fs.existsSync(GLOBAL_ENV_PATH)) {
    Object.assign(envVars, dotenv.parse(fs.readFileSync(GLOBAL_ENV_PATH, "utf-8")));
  }

  const globalRaw = readJsonFile(GLOBAL_CONFIG_PATH) ?? DEFAULT_CONFIG;
  const projectRaw = projectRoot
    ? readJsonFile(path.join(projectRoot, ".agent-council", "agents.json"))
    : null;

  const mergedHub = {
    ...DEFAULT_CONFIG.hubSettings,
    ...(globalRaw.hubSettings ?? {}),
    ...(projectRaw?.hubSettings ?? {}),
  };

  const specialistMap = new Map<string, SpecialistConfig>();
  for (const s of globalRaw.specialists ?? []) {
    specialistMap.set(s.id, s as SpecialistConfig);
  }
  for (const s of projectRaw?.specialists ?? []) {
    const existing = specialistMap.get(s.id);
    if (existing) {
      specialistMap.set(s.id, {
        ...existing,
        ...s,
        provider: { ...existing.provider, ...(s.provider ?? {}) },
        sandbox: { ...existing.sandbox, ...(s.sandbox ?? {}) },
      } as SpecialistConfig);
    } else {
      specialistMap.set(s.id, s as SpecialistConfig);
    }
  }

  const specialists = Array.from(specialistMap.values()).map((s) => ({
    ...s,
    provider: {
      ...s.provider,
      baseUrl: interpolateEnv(s.provider.baseUrl, envVars),
      apiKey: interpolateEnv(s.provider.apiKey, envVars),
    },
  }));

  return CouncilConfigSchema.parse({
    version: projectRaw?.version ?? globalRaw.version ?? "1.0",
    hubSettings: mergedHub,
    specialists,
  });
}
