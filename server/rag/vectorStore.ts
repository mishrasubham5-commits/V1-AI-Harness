import fs from 'fs';
import path from 'path';
import { GoogleGenAI } from '@google/genai';
import OpenAI from 'openai';
import { GEMINI_EMBEDDING_MODEL } from '../config/models.ts';
import type { TextChunk } from './chunker.ts';
import { deleteStoredUploadFile } from './extractor.ts';

export type DocumentScope = 'temporary' | 'permanent';
export type EmbeddingProviderTag = 'gemini' | 'openai' | 'lexical';

export interface EmbeddingUsageInfo {
  provider: 'gemini' | 'openai';
  model: string;
  inputTokens: number | null;
  totalTokens: number | null;
  latencyMs: number;
  status: 'success' | 'error';
}

export interface VectorChunkRecord {
  chunkId: string;
  documentId: string;
  documentName: string;
  ownerId: string;
  scope: DocumentScope;
  conversationId: string;
  pageOrSection: string;
  text: string;
  embedding: number[];
  embeddingProvider?: EmbeddingProviderTag;
  createdAt: string;
}

export interface RetrievedChunk {
  documentId: string;
  documentName: string;
  pageOrSection: string;
  scope: DocumentScope;
  text: string;
  score: number;
}

const VECTORS_DIR = path.resolve(process.cwd(), 'data', 'vectors');
const MAX_TEMP_AGE_MS = 24 * 60 * 60 * 1000; // 24 hours retention for temporary chat documents

function resolveSafeVectorFile(uid: string): string {
  if (!/^[a-zA-Z0-9_\-]+$/.test(uid)) {
    throw new Error('Invalid user identifier.');
  }
  if (!fs.existsSync(VECTORS_DIR)) {
    fs.mkdirSync(VECTORS_DIR, { recursive: true, mode: 0o700 });
  }
  const resolved = path.resolve(VECTORS_DIR, `${uid}.json`);
  if (!resolved.startsWith(VECTORS_DIR + path.sep)) {
    throw new Error('Invalid vector store path.');
  }
  return resolved;
}

function readUserVectors(uid: string): VectorChunkRecord[] {
  const filePath = resolveSafeVectorFile(uid);
  if (!fs.existsSync(filePath)) {
    return [];
  }
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw) as VectorChunkRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeUserVectors(uid: string, records: VectorChunkRecord[]): void {
  const filePath = resolveSafeVectorFile(uid);
  const tmpFile = `${filePath}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(records), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpFile, filePath);
}

function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length === 0 || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

const STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'are', 'was', 'were',
  'have', 'has', 'had', 'what', 'when', 'where', 'which', 'who', 'how', 'why',
  'can', 'could', 'would', 'should', 'about', 'into', 'your', 'our', 'their',
]);

function tokenizeForLexical(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !STOPWORDS.has(t));
}

function lexicalScore(queryText: string, docText: string, docName = ''): number {
  const qTokens = tokenizeForLexical(queryText);
  if (qTokens.length === 0) return 0.2;
  const lowerDoc = `${docName} ${docText}`.toLowerCase();
  const docTokens = new Set(tokenizeForLexical(`${docName} ${docText}`));
  let hits = 0;
  for (const tok of qTokens) {
    if (docTokens.has(tok) || lowerDoc.includes(tok)) {
      hits++;
    }
  }
  const cleanPhrase = queryText.trim().toLowerCase();
  const phraseBoost = cleanPhrase.length >= 6 && lowerDoc.includes(cleanPhrase) ? 0.25 : 0;
  return Math.min(1, hits / qTokens.length + phraseBoost);
}

async function generateGeminiEmbeddings(
  geminiApiKey: string,
  texts: string[]
): Promise<{ embeddings: number[][]; model: string; inputTokens: number | null; totalTokens: number | null }> {
  const ai = new GoogleGenAI({
    apiKey: geminiApiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const modelsToTry = [GEMINI_EMBEDDING_MODEL, 'gemini-embedding-001'];
  let lastErr: unknown = null;

  for (const embModel of modelsToTry) {
    try {
      const embeddings: number[][] = [];
      const batchSize = 20;
      let allReported = true;
      let sumPromptTokens = 0;
      let sumTotalTokens = 0;

      for (let i = 0; i < texts.length; i += batchSize) {
        const batch = texts.slice(i, i + batchSize);
        const result = await ai.models.embedContent({
          model: embModel,
          contents: batch,
        });
        const batchVectors = (result.embeddings ?? []).map((item) => item.values ?? []);
        if (batchVectors.length !== batch.length) {
          throw new Error('Unexpected Gemini embedding batch length.');
        }
        embeddings.push(...batchVectors);

        const meta = (
          result as { usageMetadata?: { promptTokenCount?: number; totalTokenCount?: number } }
        ).usageMetadata;
        if (typeof meta?.promptTokenCount === 'number') {
          sumPromptTokens += meta.promptTokenCount;
          sumTotalTokens +=
            typeof meta.totalTokenCount === 'number' ? meta.totalTokenCount : meta.promptTokenCount;
        } else {
          allReported = false;
        }
      }

      return {
        embeddings,
        model: embModel,
        inputTokens: allReported ? sumPromptTokens : null,
        totalTokens: allReported ? sumTotalTokens : null,
      };
    } catch (err) {
      lastErr = err;
    }
  }

  throw lastErr instanceof Error ? lastErr : new Error('Gemini embedding failed.');
}

async function generateOpenAIEmbeddings(
  openaiApiKey: string,
  texts: string[]
): Promise<{ embeddings: number[][]; model: string; inputTokens: number | null; totalTokens: number | null }> {
  const model = 'text-embedding-3-small';
  const client = new OpenAI({ apiKey: openaiApiKey, timeout: 25_000 });
  const embeddings: number[][] = [];
  const batchSize = 50;
  let allReported = true;
  let sumPromptTokens = 0;
  let sumTotalTokens = 0;

  for (let i = 0; i < texts.length; i += batchSize) {
    const batch = texts.slice(i, i + batchSize);
    const res = await client.embeddings.create({
      model,
      input: batch,
    });
    for (const item of res.data) {
      embeddings.push(item.embedding);
    }
    if (typeof res.usage?.prompt_tokens === 'number') {
      sumPromptTokens += res.usage.prompt_tokens;
      sumTotalTokens +=
        typeof res.usage.total_tokens === 'number' ? res.usage.total_tokens : res.usage.prompt_tokens;
    } else {
      allReported = false;
    }
  }

  if (embeddings.length !== texts.length) {
    throw new Error('Unexpected OpenAI embedding batch length.');
  }
  return {
    embeddings,
    model,
    inputTokens: allReported ? sumPromptTokens : null,
    totalTokens: allReported ? sumTotalTokens : null,
  };
}

export async function indexDocumentChunks(params: {
  uid: string;
  geminiApiKey?: string | null;
  openaiApiKey?: string | null;
  documentId: string;
  documentName: string;
  scope: DocumentScope;
  conversationId: string;
  chunks: TextChunk[];
}): Promise<{
  chunkCount: number;
  indexMode: EmbeddingProviderTag;
  records: VectorChunkRecord[];
  embeddingUsage?: EmbeddingUsageInfo;
}> {
  const { uid, geminiApiKey, openaiApiKey, documentId, documentName, scope, conversationId, chunks } = params;
  if (chunks.length === 0) {
    return { chunkCount: 0, indexMode: 'lexical', records: [] };
  }

  const chunkTexts = chunks.map((c) => c.text);
  let vectors: number[][] | null = null;
  let indexMode: EmbeddingProviderTag = 'lexical';
  let embeddingUsage: EmbeddingUsageInfo | undefined;

  if (geminiApiKey) {
    const embStart = Date.now();
    try {
      const res = await generateGeminiEmbeddings(geminiApiKey, chunkTexts);
      vectors = res.embeddings;
      indexMode = 'gemini';
      embeddingUsage = {
        provider: 'gemini',
        model: res.model,
        inputTokens: res.inputTokens,
        totalTokens: res.totalTokens,
        latencyMs: Date.now() - embStart,
        status: 'success',
      };
    } catch {
      vectors = null;
    }
  }

  if (!vectors && openaiApiKey) {
    const embStart = Date.now();
    try {
      const res = await generateOpenAIEmbeddings(openaiApiKey, chunkTexts);
      vectors = res.embeddings;
      indexMode = 'openai';
      embeddingUsage = {
        provider: 'openai',
        model: res.model,
        inputTokens: res.inputTokens,
        totalTokens: res.totalTokens,
        latencyMs: Date.now() - embStart,
        status: 'success',
      };
    } catch {
      vectors = null;
    }
  }

  const now = new Date().toISOString();
  const newRecords: VectorChunkRecord[] = chunks.map((chunk, idx) => ({
    chunkId: `${documentId}_${chunk.chunkIndex}`,
    documentId,
    documentName,
    ownerId: uid,
    scope,
    conversationId: scope === 'temporary' ? conversationId : '',
    pageOrSection: chunk.pageOrSection,
    text: chunk.text,
    embedding: vectors?.[idx] ?? [],
    embeddingProvider: indexMode,
    createdAt: now,
  }));

  const existing = readUserVectors(uid).filter((r) => r.documentId !== documentId);
  writeUserVectors(uid, [...existing, ...newRecords]);
  return { chunkCount: newRecords.length, indexMode, records: newRecords, embeddingUsage };
}

export function hydrateDocumentChunks(uid: string, incomingRecords: VectorChunkRecord[]): number {
  if (incomingRecords.length === 0) return 0;
  const existing = readUserVectors(uid);
  const existingIds = new Set(existing.map((r) => r.chunkId));
  let added = 0;

  const merged = [...existing];
  for (const rec of incomingRecords) {
    if (rec.ownerId !== uid) continue;
    if (!rec.chunkId || !rec.documentId || typeof rec.text !== 'string') continue;
    if (existingIds.has(rec.chunkId)) continue;
    existingIds.add(rec.chunkId);
    merged.push({
      chunkId: rec.chunkId.slice(0, 160),
      documentId: rec.documentId.slice(0, 128),
      documentName: String(rec.documentName || 'Document').slice(0, 255),
      ownerId: uid,
      scope: rec.scope === 'temporary' ? 'temporary' : 'permanent',
      conversationId: rec.scope === 'temporary' ? String(rec.conversationId || '').slice(0, 128) : '',
      pageOrSection: String(rec.pageOrSection || 'Section').slice(0, 100),
      text: rec.text.slice(0, 4000),
      embedding: Array.isArray(rec.embedding) ? rec.embedding.filter((n) => typeof n === 'number').slice(0, 4096) : [],
      embeddingProvider:
        rec.embeddingProvider === 'gemini' || rec.embeddingProvider === 'openai' ? rec.embeddingProvider : 'lexical',
      createdAt: rec.createdAt || new Date().toISOString(),
    });
    added++;
  }

  if (added > 0) {
    writeUserVectors(uid, merged);
  }
  return added;
}

export async function queryUserVectors(params: {
  uid: string;
  geminiApiKey?: string | null;
  openaiApiKey?: string | null;
  query: string;
  conversationId?: string;
  topK?: number;
  attachedDocumentIds?: string[];
  onEmbeddingUsage?: (usage: EmbeddingUsageInfo) => void;
}): Promise<RetrievedChunk[]> {
  const {
    uid,
    geminiApiKey,
    openaiApiKey,
    query,
    conversationId = '',
    topK = 6,
    attachedDocumentIds = [],
    onEmbeddingUsage,
  } = params;
  const allRecords = readUserVectors(uid);
  const now = Date.now();

  // Filter strictly to user-owned documents authorized for this conversation (or permanent KB)
  const authorized = allRecords.filter((rec) => {
    if (rec.ownerId !== uid) return false;
    if (rec.scope === 'permanent') return true;
    const age = now - Date.parse(rec.createdAt);
    if (!Number.isNaN(age) && age > MAX_TEMP_AGE_MS) return false;
    if (attachedDocumentIds.includes(rec.documentId)) return true;
    return Boolean(conversationId && rec.conversationId === conversationId);
  });

  if (authorized.length === 0) {
    return [];
  }

  const trimmedQuery = query.slice(0, 2000);
  let geminiQueryVector: number[] | null = null;
  let openaiQueryVector: number[] | null = null;

  const hasGeminiVecs = authorized.some(
    (r) => r.embedding.length > 0 && (r.embeddingProvider === 'gemini' || !r.embeddingProvider)
  );
  const hasOpenaiVecs = authorized.some(
    (r) => r.embedding.length > 0 && r.embeddingProvider === 'openai'
  );

  if (hasGeminiVecs && geminiApiKey) {
    const embStart = Date.now();
    try {
      const res = await generateGeminiEmbeddings(geminiApiKey, [trimmedQuery]);
      [geminiQueryVector] = res.embeddings;
      onEmbeddingUsage?.({
        provider: 'gemini',
        model: res.model,
        inputTokens: res.inputTokens,
        totalTokens: res.totalTokens,
        latencyMs: Date.now() - embStart,
        status: 'success',
      });
    } catch {
      geminiQueryVector = null;
    }
  }

  if (hasOpenaiVecs && openaiApiKey) {
    const embStart = Date.now();
    try {
      const res = await generateOpenAIEmbeddings(openaiApiKey, [trimmedQuery]);
      [openaiQueryVector] = res.embeddings;
      onEmbeddingUsage?.({
        provider: 'openai',
        model: res.model,
        inputTokens: res.inputTokens,
        totalTokens: res.totalTokens,
        latencyMs: Date.now() - embStart,
        status: 'success',
      });
    } catch {
      openaiQueryVector = null;
    }
  }

  const scored: RetrievedChunk[] = authorized.map((rec) => {
    let score = 0;
    if (
      geminiQueryVector &&
      rec.embedding.length === geminiQueryVector.length &&
      (rec.embeddingProvider === 'gemini' || !rec.embeddingProvider)
    ) {
      score = cosineSimilarity(geminiQueryVector, rec.embedding);
    } else if (
      openaiQueryVector &&
      rec.embedding.length === openaiQueryVector.length &&
      rec.embeddingProvider === 'openai'
    ) {
      score = cosineSimilarity(openaiQueryVector, rec.embedding);
    } else {
      // Lexical keyword overlap score (also boosts recently uploaded conversation docs)
      score = lexicalScore(trimmedQuery, rec.text, rec.documentName) * 0.75;
    }

    return {
      documentId: rec.documentId,
      documentName: rec.documentName,
      pageOrSection: rec.pageOrSection,
      scope: rec.scope,
      text: rec.text,
      score,
    };
  });

  const relevant = scored
    .filter((item) => item.score >= 0.15)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);

  if (relevant.length > 0) {
    return relevant;
  }

  // Fallback for broad summarization queries ("summarize this pdf", "what does this document say")
  return authorized.slice(0, topK).map((rec) => ({
    documentId: rec.documentId,
    documentName: rec.documentName,
    pageOrSection: rec.pageOrSection,
    scope: rec.scope,
    text: rec.text,
    score: 0.15,
  }));
}

export function hasAuthorizedDocuments(uid: string, conversationId?: string): boolean {
  const now = Date.now();
  const records = readUserVectors(uid);
  return records.some((rec) => {
    if (rec.ownerId !== uid) return false;
    if (rec.scope === 'permanent') return true;
    const age = now - Date.parse(rec.createdAt);
    if (!Number.isNaN(age) && age > MAX_TEMP_AGE_MS) return false;
    return Boolean(conversationId && rec.conversationId === conversationId);
  });
}

export async function removeDocumentVectors(uid: string, documentId: string): Promise<void> {
  const existing = readUserVectors(uid);
  const filtered = existing.filter((r) => r.documentId !== documentId);
  if (filtered.length !== existing.length) {
    writeUserVectors(uid, filtered);
  }
  await deleteStoredUploadFile(uid, documentId);
}

export async function cleanupTemporaryDocuments(uid: string, conversationId?: string): Promise<string[]> {
  const now = Date.now();
  const existing = readUserVectors(uid);
  const removedDocIds = new Set<string>();

  const kept = existing.filter((rec) => {
    if (rec.scope !== 'temporary') return true;
    const isTargetConv = conversationId && rec.conversationId === conversationId;
    const age = now - Date.parse(rec.createdAt);
    const isExpired = !Number.isNaN(age) && age > MAX_TEMP_AGE_MS;
    if (isTargetConv || isExpired) {
      removedDocIds.add(rec.documentId);
      return false;
    }
    return true;
  });

  if (removedDocIds.size > 0) {
    writeUserVectors(uid, kept);
    for (const docId of removedDocIds) {
      await deleteStoredUploadFile(uid, docId);
    }
  }

  return Array.from(removedDocIds);
}

export function getDocumentTextForEvaluation(
  uid: string,
  documentId: string
): { documentName: string; text: string } | null {
  const records = readUserVectors(uid).filter(
    (rec) => rec.ownerId === uid && rec.documentId === documentId
  );
  if (records.length === 0) return null;

  const sorted = [...records].sort((a, b) => {
    const idxA = Number(a.chunkId.split('_').pop() ?? 0);
    const idxB = Number(b.chunkId.split('_').pop() ?? 0);
    return idxA - idxB;
  });

  const documentName = sorted[0].documentName || 'Attached Document';
  const combined = sorted
    .map((r) => `[${r.pageOrSection}]\n${r.text}`)
    .join('\n\n')
    .slice(0, 30_000);

  return { documentName, text: combined };
}

export function deleteAllUserVectors(uid: string): void {
  const filePath = resolveSafeVectorFile(uid);
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }
}

