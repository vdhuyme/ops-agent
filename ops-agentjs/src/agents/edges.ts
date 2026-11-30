import { AIMessage } from "@langchain/core/messages";
import { END } from "@langchain/langgraph";

import { agentSettings } from "../configs/settings.js";
import type { AgentStateType } from "./state.js";

const hasToolCalls = (state: AgentStateType): boolean => {
  const lastMessage = state.messages.at(-1);
  return (
    AIMessage.isInstance(lastMessage) &&
    Boolean(lastMessage.tool_calls?.length)
  );
};

export function shouldContinue(state: AgentStateType): "tools" | typeof END {
  return hasToolCalls(state) ? "tools" : END;
}

export function routeAfterTools(state: AgentStateType): "rewrite" | "agent" {
  const maxAttempts = agentSettings.maxSearchAttempts;
  const attempts = state.searchAttempts;
  const empty = state.lastSearchEmpty;

  console.info(
    "route_after_tools: attempts=%d max=%d empty=%s",
    attempts,
    maxAttempts,
    empty,
  );

  return empty && attempts < maxAttempts ? "rewrite" : "agent";
}
