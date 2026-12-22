import { existsSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const PUERTO = 3100;

// Clave pública de usar y tirar: sin ella las pantallas de avisos se dan por apagadas.
process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ||=
  "BE4dlRg4bcHQeB7EzyUxPXmBajhPdU4Cr0I9Y3xCh7xXEQhkyIwxqUKpWGrn7Vthf_jiBjmMB8vyUXL10yrMLY0";

export default defineConfig({
  testDir: "./e2e",
  forbidOnly: !!process.env.CI,
  use: { baseURL: `http://localhost:${PUERTO}`, locale: "es-PE" },
  projects: [{ name: "movil", use: { ...devices["Pixel 7"] } }],
  webServer: {
    command: `pnpm build && pnpm start --port ${PUERTO}`,
    url: `http://localhost:${PUERTO}`,
    reuseExistingServer: false,
    timeout: 180_000,
  },
});
