import { tool } from "@langchain/core/tools";
import { ToolNode } from "@langchain/langgraph/prebuilt";
import { z } from "zod";

import { getVectorStore } from "./vector-store.js";

const SEARCH_DESCRIPTION = `Tìm trong kho tài liệu (chính sách, FAQ, hướng dẫn, gói cước).

Dùng khi khách hỏi về chính sách, gói dịch vụ, thủ tục,
thời hạn hoặc bất kỳ câu hỏi nào cần tra cứu tài liệu nội bộ.`;

const describeError = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

export const searchKnowledgeBase = tool(
  async ({ query }) => {
    try {
      const store = await getVectorStore();
      return await store.query(query, 5);
    } catch (error) {
      console.error("Knowledge base query failed for query=%o", query, error);
      return `Lỗi truy vấn knowledge base: ${describeError(error)}`;
    }
  },
  {
    name: "search_knowledge_base",
    description: SEARCH_DESCRIPTION,
    schema: z.object({
      query: z.string().min(1, "query is required"),
    }),
  },
);

export const tools = [searchKnowledgeBase];
export const toolNode = new ToolNode(tools);
