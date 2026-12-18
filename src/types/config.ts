import { z } from "zod";

export const ProviderSchema = z.object({
  protocol: z.literal("openai-compatible").default("openai-compatible"),
  baseUrl: z.string().url(),
  apiKey: z.string().default("ollama"),
  model: z.string().min(1),
  temperature: z.number().min(0).max(2).default(0.2),
  maxTokens: z.number().int().positive().default(16384),
  timeoutSeconds: z.number().int().positive().default(300),
});

export const SandboxSchema = z.object({
  mode: z.literal("read-only").default("read-only"),
  allowedExtensions: z.array(z.string()).default(["*"]),
  maxFilesPerTask: z.number().int().positive().default(60),
  maxTotalBytes: z.number().int().positive().default(1048576),
});

export const SpecialistSchema = z.object({
  id: z.string().min(1),
  enabled: z.boolean().default(true),
  name: z.string().min(1),
  role: z.string().min(1),
  provider: ProviderSchema,
  sandbox: SandboxSchema.default({}),
  systemPrompt: z.string().min(1),
});

export const HubSettingsSchema = z.object({
  daemonPort: z.number().int().min(1024).max(65535).default(49152),
  maxConcurrentWorkers: z.number().int().positive().default(3),
  maxCritiqueRounds: z.number().int().positive().default(3),
  taskTimeoutSeconds: z.number().int().positive().default(420),
  enableDesktopNotification: z.boolean().default(true),
  autoIgnoreRunsDir: z.boolean().default(true),
  globalBlockedPaths: z.array(z.string()).default([
    "**/.env*",
    "**/*.pem",
    "**/*.key",
    "**/.git/**",
    "**/node_modules/**",
    "**/vendor/**",
  ]),
});

export const CouncilConfigSchema = z.object({
  $schema: z.string().optional(),
  version: z.string().default("1.0"),
  hubSettings: HubSettingsSchema.default({}),
  specialists: z.array(SpecialistSchema).default([]),
});

export type CouncilConfig = z.infer<typeof CouncilConfigSchema>;
export type SpecialistConfig = z.infer<typeof SpecialistSchema>;
export type HubSettings = z.infer<typeof HubSettingsSchema>;
