import { z } from 'zod';

export const SupportedRuntimes = z.enum(["node", "python", "php", "go", "rust", "static", "unknown"]);

export const ManifestSchema = z.object({
  summary: z.string().describe("A concise summary of what this project does and its core features."),
  project: z.object({
    framework: z.string().describe("The primary framework used (e.g., NestJS, React, Laravel)."),
    language: z.string().describe("The primary programming language (e.g., TypeScript, Python, PHP)."),
    runtime: SupportedRuntimes.describe("The runtime environment required to run this project.")
  }),
  packageManager: z.string().nullable().describe("The package manager detected (e.g., npm, pnpm, pip, composer)."),
  build: z.object({
    install: z.object({
      command: z.string(),
      args: z.array(z.string()),
    }).nullable().describe("Install dependencies securely. e.g. command: 'npm', args: ['ci']"),
    build: z.object({
      command: z.string(),
      args: z.array(z.string()),
    }).nullable().describe("Build project securely. e.g. command: 'npm', args: ['run', 'build']"),
    start: z.object({
      command: z.string(),
      args: z.array(z.string()),
    }).describe("Start production server securely. e.g. command: 'node', args: ['dist/main.js']")
  }),
  ports: z.array(
    z.number().int().min(1).max(65535)
  ).min(1).describe("List of ports the application listens on. App MUST bind to 0.0.0.0 internally."),
  envVars: z.array(z.object({
    name: z.string().describe("Name of the environment variable (e.g., DATABASE_URL)."),
    required: z.boolean().describe("Whether this variable is strictly required for the app to start."),
    description: z.string().describe("What this variable is used for.")
  })).describe("List of environment variables required by the project.")
});

export type ProjectManifest = z.infer<typeof ManifestSchema>;
