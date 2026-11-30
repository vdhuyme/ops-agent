import { END, START, StateGraph } from "@langchain/langgraph";

import { agentSettings, ollamaSettings } from "../configs/settings.js";
import { routeAfterTools, shouldContinue } from "./edges.js";
import { callModel, gradeSearch, rewriteQuery } from "./nodes.js";
import { AgentState } from "./state.js";
import { toolNode } from "./tools.js";

const MAX_SEARCH_ATTEMPTS = agentSettings.maxSearchAttempts;

const workflow = new StateGraph(AgentState)
  .addNode("agent", callModel)
  .addNode("tools", toolNode)
  .addNode("grade", gradeSearch)
  .addNode("rewrite", rewriteQuery)
  .addEdge(START, "agent")
  .addConditionalEdges("agent", shouldContinue, {
    tools: "tools",
    [END]: END,
  })
  .addEdge("tools", "grade")
  .addConditionalEdges("grade", routeAfterTools, {
    rewrite: "rewrite",
    agent: "agent",
  })
  .addEdge("rewrite", "agent");

export const graph = workflow.compile();

console.info(
  "Graph compiled: model=%s max_search_attempts=%d",
  ollamaSettings.modelName,
  MAX_SEARCH_ATTEMPTS,
);
