import { MessagesValue, StateSchema } from "@langchain/langgraph";
import { z } from "zod";

export const AgentState = new StateSchema({
  messages: MessagesValue,
  searchAttempts: z.number().int().default(0),
  lastSearchEmpty: z.boolean().default(false),
});

export type AgentStateType = typeof AgentState.State;
export type AgentStateUpdate = typeof AgentState.Update;
