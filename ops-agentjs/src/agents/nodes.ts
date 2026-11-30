import { HumanMessage, SystemMessage } from "@langchain/core/messages";

import { agentSettings } from "../configs/settings.js";
import { contentToText } from "./messages.js";
import { model } from "./model.js";
import { renderSystemPrompt } from "./prompt.js";
import type { AgentStateType } from "./state.js";

const isEmptyResult = (content: string): boolean =>
  content.includes("Không tìm thấy") || content.trim().length === 0;

export async function callModel(state: AgentStateType) {
  const messages = [
    new SystemMessage(renderSystemPrompt()),
    ...state.messages,
  ];

  const response = await model.invoke(messages);
  return { messages: [response] };
}

export function gradeSearch(state: AgentStateType) {
  const last = state.messages.at(-1);
  const content = contentToText(last?.content);
  const empty = isEmptyResult(content);
  const attempts = state.searchAttempts + 1;

  console.info(
    "grade_search: attempts=%d empty=%s content_len=%d",
    attempts,
    empty,
    content.trim().length,
  );

  return {
    searchAttempts: attempts,
    lastSearchEmpty: empty,
  };
}

export function rewriteQuery(state: AgentStateType) {
  const maxAttempts = agentSettings.maxSearchAttempts;
  const nextAttempt = state.searchAttempts + 1;

  console.info("rewrite_query: attempt %d/%d", nextAttempt, maxAttempts);

  return {
    messages: [
      new HumanMessage(
        "Kết quả search vừa rỗng. Hãy VIẾT LẠI query " +
          "(thêm từ đồng nghĩa, tách câu đơn giản hơn, " +
          "thử dùng từ khoá khác) rồi gọi lại " +
          "search_knowledge_base ngay. " +
          `(Lần thử ${nextAttempt}/${maxAttempts})`,
      ),
    ],
  };
}
