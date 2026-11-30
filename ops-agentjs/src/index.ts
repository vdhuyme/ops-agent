import { HumanMessage, type BaseMessage } from "@langchain/core/messages";
import { stdin, stdout } from "node:process";
import { createInterface } from "node:readline/promises";

import { graph, messageToText } from "./agents/index.js";

type PromptReader = ReturnType<typeof createInterface>;

const EXIT_INPUTS = ["exit", "quit"];

const isExitInput = (input: string): boolean =>
  EXIT_INPUTS.includes(input.toLowerCase());

const askForInput = async (reader: PromptReader): Promise<string> =>
  (await reader.question("Bạn: ")).trim();

async function invokeGraphForInput(
  messages: readonly BaseMessage[],
  input: string,
): Promise<readonly BaseMessage[]> {
  const nextMessages = [...messages, new HumanMessage(input)];

  try {
    const result = await graph.invoke({ messages: nextMessages });
    const resultMessages = result.messages ?? [];
    console.log(`\nTrợ lý: ${messageToText(resultMessages.at(-1))}\n`);
    return resultMessages;
  } catch (error) {
    console.error("Lỗi:", error);
    return messages;
  }
}

async function runConversation(
  reader: PromptReader,
  messages: readonly BaseMessage[] = [],
): Promise<void> {
  const input = await askForInput(reader);
  if (!input) return runConversation(reader, messages);
  if (isExitInput(input)) return;

  const nextMessages = await invokeGraphForInput(messages, input);
  return runConversation(reader, nextMessages);
}

const reader = createInterface({ input: stdin, output: stdout });
console.log("CANTHOWASSCO assistant — gõ 'exit' để thoát.");
await runConversation(reader);
reader.close();
