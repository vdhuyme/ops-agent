import { ChatOllama } from "@langchain/ollama";

import { ollamaSettings } from "../configs/settings.js";
import { tools } from "./tools.js";

export const model = new ChatOllama({
  model: ollamaSettings.modelName,
  baseUrl: ollamaSettings.modelUrl,
  think: false,
}).bindTools(tools);
