import { config as injectEnvFromFile } from "dotenv";
import { z } from "zod";

import { envFilePath } from "./paths.js";

injectEnvFromFile({ path: envFilePath, quiet: true });

const ollamaEnvSchema = z.object({
  OLLAMA_MODEL_NAME: z.string().min(1, "OLLAMA_MODEL_NAME is required"),
  OLLAMA_MODEL_URL: z.url("OLLAMA_MODEL_URL must be a valid URL"),
});

const agentEnvSchema = z.object({
  AGENT_MAX_SEARCH_ATTEMPTS: z.coerce.number().int().positive().default(3),
});

const ollamaEnv = ollamaEnvSchema.parse(process.env);
const agentEnv = agentEnvSchema.parse(process.env);

export const ollamaSettings = {
  modelName: ollamaEnv.OLLAMA_MODEL_NAME,
  modelUrl: ollamaEnv.OLLAMA_MODEL_URL,
};

export const agentSettings = {
  maxSearchAttempts: agentEnv.AGENT_MAX_SEARCH_ATTEMPTS,
};
