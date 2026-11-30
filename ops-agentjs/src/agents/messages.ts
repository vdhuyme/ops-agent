import type { BaseMessage } from "@langchain/core/messages";

function isTextBlock(block: unknown): block is { text: string } {
  return (
    typeof block === "object" &&
    block !== null &&
    "text" in block &&
    typeof (block as { text: unknown }).text === "string"
  );
}

export function contentToText(content: unknown): string {
  if (typeof content === "string") return content;

  if (Array.isArray(content)) {
    return content
      .map((block) => (isTextBlock(block) ? block.text : ""))
      .join("");
  }

  return "";
}

export function messageToText(message: BaseMessage | undefined): string {
  return message ? contentToText(message.content) : "";
}
