import { existsSync } from "node:fs";
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { DefaultEmbeddingFunction } from "@chroma-core/default-embed";
import { connect, type Connection, type Table } from "@lancedb/lancedb";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";

import { dataDir, lancedbDir } from "../configs/paths.js";

export interface KnowledgeChunk {
  id: string;
  text: string;
  source: string;
}

interface KnowledgeRow extends KnowledgeChunk {
  [key: string]: unknown;
  vector: number[];
  model: string;
}

export type Embedder = (texts: string[]) => Promise<number[][]>;

const TABLE_NAME = "ops_agent";
const MODEL_NAME = "Xenova/all-MiniLM-L6-v2";
const DEFAULT_RESULT_COUNT = 5;
const CHUNK_SIZE = 500;
const CHUNK_OVERLAP = 50;
const DEFAULT_STORE_CACHE_KEY = "default";
const NO_RESULT_PREFIX = "Không tìm thấy thông tin cho:";

const noResult = (query: string): string => `${NO_RESULT_PREFIX} ${query}`;

const collectAsyncValues = async <T>(
  iterator: AsyncIterator<T>,
  values: readonly T[] = [],
): Promise<readonly T[]> => {
  const next = await iterator.next();
  if (next.done) return values;
  return collectAsyncValues(iterator, [...values, next.value]);
};

async function readChunksFromFile(
  name: string,
  splitter: RecursiveCharacterTextSplitter,
): Promise<readonly KnowledgeChunk[]> {
  const content = await readFile(join(dataDir, name), "utf8");
  const parts = await splitter.splitText(content);
  return parts.map((text, index) => ({
    id: `${name}_${index}`,
    text,
    source: name,
  }));
}

async function readMarkdownChunksFromDirectory(
  splitter: RecursiveCharacterTextSplitter,
): Promise<readonly KnowledgeChunk[]> {
  if (!existsSync(dataDir)) {
    throw new Error(
      `Knowledge directory '${dataDir}' does not exist. ` +
        "Create it and add at least one .md file.",
    );
  }

  const files = (await readdir(dataDir))
    .filter((name) => name.toLowerCase().endsWith(".md"))
    .sort();
  const groups = await Promise.all(
    files.map((name) => readChunksFromFile(name, splitter)),
  );
  const chunks = groups.flatMap((group) => group);

  if (chunks.length === 0) {
    throw new Error(
      `No .md files found in ${dataDir}. ` +
        "Add at least one markdown file for the knowledge base.",
    );
  }

  return chunks;
}

async function findExistingTable(db: Connection): Promise<Table | undefined> {
  const iterator = db.listTables()[Symbol.asyncIterator]();
  const tableNames = await collectAsyncValues(iterator);
  return tableNames.includes(TABLE_NAME)
    ? await db.openTable(TABLE_NAME)
    : undefined;
}

async function getStoredModel(table: Table): Promise<string | undefined> {
  const schema = await table.schema();
  const hasModelField = schema.fields.some(
    (field) => field.name === "model",
  );
  if (!hasModelField) return undefined;

  const rows = await table.query().select(["model"]).limit(1).toArray();
  const value = rows[0]?.model;
  return typeof value === "string" ? value : undefined;
}

async function reuseMatchingTableOrDropStaleTable(
  db: Connection,
): Promise<Table | undefined> {
  const table = await findExistingTable(db);
  if (!table) return undefined;

  const storedModel = await getStoredModel(table);
  const count = await table.countRows();
  const canReuse = count > 0 && storedModel === MODEL_NAME;

  if (canReuse) {
    console.info(
      `Using ${count} chunks from LanceDB table '${TABLE_NAME}'.`,
    );
    return table;
  }

  console.info(
    `Dropping stale LanceDB table '${TABLE_NAME}' ` +
      `(model=${storedModel ?? "unknown"}, rows=${count}).`,
  );
  await db.dropTable(TABLE_NAME);
  return undefined;
}

async function createTableFromChunks(
  db: Connection,
  embed: Embedder,
  splitter: RecursiveCharacterTextSplitter,
): Promise<Table> {
  console.info(`Creating LanceDB table '${TABLE_NAME}'...`);
  const chunks = await readMarkdownChunksFromDirectory(splitter);
  const embeddings = await embed(chunks.map((chunk) => chunk.text));

  if (embeddings.length !== chunks.length) {
    throw new Error("Embedder returned an unexpected number of vectors.");
  }

  const rows = chunks.map((chunk, index) => ({
    ...chunk,
    vector: embeddings[index],
    model: MODEL_NAME,
  }));
  const created = await db.createTable(TABLE_NAME, rows);
  console.info(`Saved ${rows.length} chunks to table '${TABLE_NAME}'.`);
  return created;
}

export class LocalVectorStore {
  private constructor(
    private readonly table: Table,
    private readonly embed: Embedder,
  ) {}

  static async create(
    embed: Embedder,
    splitter: RecursiveCharacterTextSplitter,
  ): Promise<LocalVectorStore> {
    const db = await connect(lancedbDir);
    const reusableTable = await reuseMatchingTableOrDropStaleTable(db);
    const table =
      reusableTable ?? (await createTableFromChunks(db, embed, splitter));
    return new LocalVectorStore(table, embed);
  }

  async query(query: string, nResults = DEFAULT_RESULT_COUNT): Promise<string> {
    const [queryVector] = await this.embed([query]);
    if (!queryVector) return noResult(query);

    const rows = (await this.table
      .vectorSearch(queryVector)
      .limit(nResults)
      .toArray()) as KnowledgeRow[];
    if (rows.length === 0) return noResult(query);

    return rows
      .map((row) => `[${row.source ?? "unknown"}]\n${row.text ?? ""}`)
      .join("\n\n---\n\n");
  }
}

const storePromiseByKey = new Map<string, Promise<LocalVectorStore>>();

const createVectorStore = async (): Promise<LocalVectorStore> => {
  const embeddingFn = new DefaultEmbeddingFunction({ modelName: MODEL_NAME });
  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize: CHUNK_SIZE,
    chunkOverlap: CHUNK_OVERLAP,
  });
  return LocalVectorStore.create(
    (texts) => embeddingFn.generate(texts),
    splitter,
  );
};

export function getVectorStore(): Promise<LocalVectorStore> {
  const existing = storePromiseByKey.get(DEFAULT_STORE_CACHE_KEY);
  if (existing) return existing;

  const created = createVectorStore().catch((error: unknown) => {
    storePromiseByKey.delete(DEFAULT_STORE_CACHE_KEY);
    throw error;
  });
  storePromiseByKey.set(DEFAULT_STORE_CACHE_KEY, created);
  return created;
}
