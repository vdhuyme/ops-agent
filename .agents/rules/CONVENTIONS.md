# TypeScript conventions for `ops-agentjs`

These rules apply to `ops-agentjs/src/**/*.ts` and to any new TypeScript code added to this project. The goal is small, explicit, reviewable code. Keep user-facing content in Vietnamese unless the requirement says otherwise.

## 1. Project boundaries

- `ops-agentjs` is standalone. Do not read from or write to the parent Python project.
- Runtime paths must come from `src/configs/paths.ts` and stay inside this package:
  - `.env`
  - `data/`
  - `.lancedb/`
  - `langgraph.json`
- Do not reintroduce `OPS_AGENT_WORKSPACE_ROOT` or a fallback to `resolve(projectRoot, "..")`.
- Use the local LangGraph config. The graph is exported from `src/agents/graph.ts` and registered in `langgraph.json` as `agents`.
- Use the JavaScript CLI binary `langgraphjs`, for example `pnpm langgraph:dev`. Do not use the Python `langgraph` executable from the parent `.venv`.
- Use ESM. Relative imports in TypeScript source must include the `.js` extension, for example `./edges.js`.
- Target Node.js `>=22` and TypeScript `^6.0.3`.

## 2. No `let` or `var`

- Use `const` only.
- Conditional values must come from a helper function, a single-level ternary, or an object lookup.
- Do not use counters or mutable local accumulators. Prefer `map`, `filter`, `flatMap`, `reduce`, and `Object.fromEntries`.
- Create new values with spread instead of mutating existing ones.
- Explicit long-lived caches are allowed, but keep them isolated in a dedicated module-level structure with a clear cache name. Do not use module-level `let` for them.

Bad:

```ts
let status = "inactive";
if (user.isVerified) status = "active";

let total = 0;
for (const item of items) total += item.price;
```

Good:

```ts
const status = user.isVerified ? "active" : "inactive";
const total = items.reduce((sum, item) => sum + item.price, 0);
const userStatus = determineUserStatus(user);
```

## 3. No nested `if` / `else`

- Maximum one level of conditional nesting in a function.
- Use guard clauses: validate error cases first, then `return` or `throw` early.
- Do not write `else` after `return` or `throw`.
- Replace long `if / else if` chains with an object lookup or an exhaustive `switch`.
- Do not nest ternaries.
- Extract complex conditions into `is...`, `has...`, `can...`, or `should...` helpers.

Bad:

```ts
if (user) {
  if (user.email) {
    if (!user.isBlocked) {
      emailSender.send(user.email, "Welcome");
    } else {
      throw new Error("blocked");
    }
  }
}
```

Good:

```ts
if (!user.email) return;
if (user.isBlocked) throw new UserBlockedError(user.id);

emailSender.send(user.email, "Welcome");
```

## 4. Function names must be specific

Do not start a function-like name with any of these prefixes:

`load`, `build`, `resolve`, `handle`, `process`, `manage`, `execute`, `do`, `init`, `helper`

This applies to function declarations, function expressions, methods, arrow functions stored in variables, and function-valued object or class properties. It does not apply to ordinary nouns such as `dockerfile`.

Use a concrete verb plus the object and, when useful, the source or condition:

`readMarkdownChunksFromDirectory`, `findUserByEmail`, `routeAfterTools`, `reuseMatchingTableOrDropStaleTable`

| Instead of | Use | When |
| --- | --- | --- |
| `load` | `read` | reading from disk |
| `load` | `fetch` | calling a network API |
| `load` / `resolve` | `find`, `get...OrThrow` | getting from DB, cache, or memory |
| `build` | `create` | creating a new object in memory |
| `build` | `render`, `format` | producing a string, prompt, or document |
| `resolve` | `select`, `pick`, `determine` | choosing from options or rules |
| `resolve` | `lookup` | reading from a map or table |

Additional naming rules:

- Name side effects honestly: a function that writes to a database or removes a table must say so.
- Pure functions must not use `save`, `send`, `update`, or other side-effect verbs.
- Do not add an `Async` suffix to Promise-returning functions.
- Avoid generic names such as `getData`, `doWork`, and `processItem`.

## 5. No comments in source code

- Do not write `//`, `/* */`, or JSDoc `/** */` comments in `src/**/*.ts`.
- Let variable names, function names, and types explain intent.
- Put design decisions, constraints, and rationale in `README.md`, an ADR, or the commit message.
- Do not leave commented-out code. Use git history.
- Do not add `TODO`, `FIXME`, `HACK`, or `XXX`.
- The only allowed exception is a required tool directive such as `@ts-expect-error` or an `oxlint-disable-*` comment. Use it only when there is no clean alternative.

## 6. Project-specific implementation rules

- `src/agents/graph.ts` owns graph definition and compilation. Nodes, edges, tools, prompt, state, and vector store stay in their own modules.
- Keep the agent state explicit: `messages`, `searchAttempts`, and `lastSearchEmpty`. Do not hide retry state in module variables.
- `search_knowledge_base` is the current tool. New tools must be added to the `tools` array so that model binding and prompt rendering stay in sync.
- Keep the Vietnamese system prompt in `src/agents/prompt.ts`. Derive tool descriptions from `tools` instead of duplicating them.
- LanceDB table name is `ops_agent`. Embeddings come from MiniLM `Xenova/all-MiniLM-L6-v2` via `@chroma-core/default-embed`.
- Preserve cache invalidation: rebuild the table when it has no rows or when the stored model differs from the current embedding model.
- Keep LLM configuration in `src/configs/settings.ts` and validate environment variables with Zod.
- Do not add ESLint. Use `oxlint` plus the small AST checker for rules oxlint cannot express.

## 7. Enforcement

Run these commands before handing off a change:

```powershell
pnpm typecheck
pnpm lint
pnpm build
```

`pnpm lint` runs:

- `oxlint src` for `no-var`, `prefer-const`, `no-else-return`, `no-nested-ternary`, `max-depth`, `no-inline-comments`, and `no-warning-comments`.
- `scripts/check-conventions.mjs` for no `let`, no comments anywhere in TypeScript source, and banned function names. This is needed because oxlint does not support ESLint-style `no-restricted-syntax` selectors.

Oxlint config lives in `.oxlintrc.json`. Do not replace it with an ESLint config.

## 8. Review checklist

1. Is there any `let`, `var`, or mutable local accumulator?
2. Is there nested `if`, unnecessary `else`, or nested ternary?
3. Does every function name say what it does and where the data comes from?
4. Is any banned prefix used?
5. Is there any comment or commented-out code?
6. Are all paths local to `ops-agentjs`?
7. Are tools, prompt rendering, and graph routing still consistent?
8. Did `pnpm typecheck`, `pnpm lint`, and `pnpm build` pass?
