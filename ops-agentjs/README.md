# ops-agentjs

`ops-agentjs` là trợ lý chăm sóc khách hàng CANTHOWASSCO viết bằng TypeScript ESM, chạy trên LangGraph và Ollama. Agent truy cứu tài liệu nội bộ bằng công cụ `search_knowledge_base`, tự viết lại query khi kết quả rỗng và trả lời bằng tiếng Việt.

Dự án đứng độc lập: `.env`, tài liệu, cache vector và `langgraph.json` đều nằm trong thư mục `ops-agentjs`. Không dùng file cấu hình hay dữ liệu của dự án Python ở thư mục cha.

## Yêu cầu

- Node.js `>=22`
- pnpm
- Ollama đang chạy và có model khớp với `.env`
- Quyền ghi vào thư mục dự án để tạo `.lancedb/`

## Cài đặt

```powershell
cd c:\CTW\code\Chores\ops-agent\ops-agentjs
pnpm install
Copy-Item .env.example .env
```

Chỉnh `.env` trước khi chạy:

| Biến | Bắt buộc | Mặc định | Ý nghĩa |
| --- | --- | --- | --- |
| `OLLAMA_MODEL_NAME` | có | - | Tên model Ollama, ví dụ `qwen3.8:latest` |
| `OLLAMA_MODEL_URL` | có | - | Địa chỉ Ollama, ví dụ `http://localhost:11434` |
| `AGENT_MAX_SEARCH_ATTEMPTS` | không | `3` | Số lần viết lại query khi search trả rỗng |
| `LANGSMITH_PROJECT` | không | - | Tên project trace, chỉ dùng khi có API key |
| `LANGSMITH_API_KEY` | không | - | API key LangSmith |

Ví dụ:

```dotenv
OLLAMA_MODEL_NAME=qwen3.8:latest
OLLAMA_MODEL_URL=http://localhost:11434
AGENT_MAX_SEARCH_ATTEMPTS=3
```

## Cấu trúc

```text
ops-agentjs/
├── data/                          # tài liệu markdown làm knowledge base
├── scripts/                       # script kiểm tra dự án
├── src/
│   ├── agents/
│   │   ├── graph.ts               # định nghĩa và compile LangGraph
│   │   ├── nodes.ts               # agent, grade, rewrite
│   │   ├── edges.ts               # điều hướng sau agent và sau grade
│   │   ├── tools.ts               # search_knowledge_base
│   │   ├── vector-store.ts        # LanceDB + MiniLM embeddings
│   │   ├── prompt.ts              # system prompt tiếng Việt
│   │   └── state.ts               # state của graph
│   ├── configs/                   # path nội bộ và settings từ .env
│   └── index.ts                   # CLI chat
├── .env.example
├── .oxlintrc.json
├── langgraph.json                 # cấu hình riêng của dự án
├── package.json
└── README.md
```

## Chạy ứng dụng

### CLI chat

```powershell
pnpm dev
```

Hoặc build rồi chạy bản compiled:

```powershell
pnpm typecheck
pnpm build
pnpm start
```

CLI nhắc `Bạn:`. Gõ câu hỏi để hỏi agent; gõ `exit` hoặc `quit` để thoát.

### LangGraph server / Studio

LangGraph CLI đã được cài ở chế độ devDependency, dùng binary `langgraphjs` của JS (không phải `langgraph` của Python):

```powershell
pnpm langgraph:dev
```

Lệnh tương đương:

```powershell
pnpm exec langgraphjs dev --config langgraph.json
```

Server mặc định chạy tại `http://localhost:2024`. Graph được đăng ký với tên `agents` tại `./src/agents/graph.ts:graph`.

## Knowledge base và cache

- Tài liệu nằm ở `data/*.md`; chỉ file `.md` được đọc.
- Embedding dùng MiniLM `Xenova/all-MiniLM-L6-v2` qua `@chroma-core/default-embed`, chạy local.
- Vector được lưu trong LanceDB tại `.lancedb/ops_agent`.
- LanceDB được mở lazily khi tool `search_knowledge_base` được gọi lần đầu; promise được cache trong process.
- Nếu table có số dòng bằng `0` hoặc model embedding khác `Xenova/all-MiniLM-L6-v2`, table cũ bị xóa và tạo lại từ `data/*.md`.
- Muốn rebuild hoàn toàn: dừng process rồi xóa thư mục `.lancedb/`.
- Muốn đổi knowledge base: thêm/sửa file trong `data/`, xóa `.lancedb/`, rồi chạy lại agent hoặc LangGraph server.
