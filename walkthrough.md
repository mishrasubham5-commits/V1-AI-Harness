# BYOK AI Harness — Production Architecture & Verification Walkthrough

## Architecture Overview (Phases 1–5)

BYOK AI Harness is a multi-tenant AI workspace built on **React 19 + TypeScript + Tailwind CSS v4** and an **Express + Node.js (`server.ts`)** backend integrated with **Firebase Authentication** and **Cloud Firestore**.

1. **Identity & Demo Isolation**:
   - Real users authenticate via Firebase Google Sign-In (`email_verified == true` enforced in both backend `requireAuth` and `firestore.rules`).
   - Guest users may explore every view via **Explore Demo Mode** (`src/lib/demoData.ts`), which operates purely in memory with synthetic data and zero backend/provider calls.
2. **Encrypted BYOK Vault (`server/vault.ts`)**:
   - OpenAI, Google Gemini, Anthropic, Tavily, and optional Gmail OAuth tokens are encrypted server-side with **AES-256-GCM** and synced as ciphertext envelopes to `/users/{uid}/credentials/{provider}`.
   - Zero plaintext keys leave the server, and zero developer-funded API fallback keys exist anywhere in the runtime.
3. **Knowledge Base & Document RAG (`server/rag/`, `server/storage/objectStore.ts`)**:
   - Supports `.pdf`, `.docx`, and `.txt` up to 20 MB with extension + magic-byte validation, private per-UID blob storage (local or GCS), chunking, and embeddings.
4. **Daily Brief & Read-Only Gmail (`server/services/dailyBrief.ts`, `server/tools/gmail.ts`)**:
   - Explicitly separates Google Sign-In from read-only Gmail access (`gmail.readonly`), includes prompt-injection isolation around email snippets, and supports recurring scheduling guarded by explicit user consent (`recurringConsent`).
5. **AI Evaluation Lab (`server/services/evaluation.ts`)**:
   - Runs Model A and Model B in parallel using only the user's configured keys, applies deterministic objective checks, evaluates ground-truth accuracy only when ground truth exists, preserves partial failures, and saves manual preference choices.
6. **Centralised Usage & Cost Engine (`server/services/pricingRegistry.ts`, `server/services/metering.ts`, `server/services/usageStore.ts`, `src/components/UsageDashboardView.tsx`)**:
   - Records every provider invocation under a parent `executionId` in a per-UID ledger (`data/usage/{uid}.json`) with idempotent duplicate prevention.
   - Computes exact USD and INR estimates from provider-reported tokens (standard input, cached input, reasoning/thinking, output, embeddings) and Tavily search credits without double counting.
   - Attaches immutable `pricingSnapshot` and daily-cached `exchangeRateSnapshot` records at execution time so historical INR costs never drift when prices or FX rates change.
   - Displays `Cost unavailable` instead of fabricating `₹0.00` whenever pricing, usage telemetry, or `TAVILY_USD_PER_CREDIT` is unavailable.

---

# Security Summary

- **Authentication & Cross-Account Isolation**: Every `/api/*` route enforces Firebase ID token verification (`requireAuth` in `server/auth.ts`). `firestore.rules` enforces `request.auth != null && request.auth.token.email_verified == true && request.auth.uid == userId`, immutable `ownerId`, schema bounds, and owner-only deletes.
- **Credential Protection**: Secrets reside solely in encrypted vault envelopes (`AES-256-GCM` with authenticated tags); UI displays masked `keyHint` strings only.
- **No Developer Fallback**: Providers (`openai`, `gemini`, `anthropic`) and tools (`tavily`) strictly fail closed unless the authenticated user has a valid decrypted credential stored for their own UID.
- **Prompt Injection & Output Sanitization**: Retrieved emails, web results, and RAG chunks are delimited and framed as untrusted context; `MarkdownRenderer.tsx` avoids raw HTML injection and blocks unsafe links (`javascript:`, `data:`).
- **Gmail Verification Gate**: `ENABLE_PUBLIC_GMAIL_OAUTH` defaults to `false`, limiting live Gmail API usage to explicit `GMAIL_TEST_USER_EMAILS` until Google OAuth Restricted Scope review completes.
- **Account & Workspace Erasure (`DELETE /api/account`)**: Authenticated users can permanently delete all server-stored vault keys, uploaded document blobs, RAG vectors, Daily Briefs, schedules, Evaluation Lab runs, Usage ledger records, revoke Gmail OAuth tokens, batch-delete all Firestore documents/subcollections, and remove their Firebase Auth account.
- **Personal Memory Retired**: Completely removed from UI, API, and Firestore rules (retained only as owner-only legacy cleanup delete permission).

---

## PoC Verification

The following automated and manual verification checks were performed for the production-readiness sign-off (with zero live paid LLM/Tavily calls):

1. **Static Compilation & Linting**:
   - `compile_applet` (Vite + TypeScript build) and `lint_applet` (`eslint`) verified cleanly.
   - `npx eslint firestore.rules` validated Firestore security rules with zero warnings or errors.
2. **Production Server Smoke Test**:
   - `npm run build` followed by `NODE_ENV=production node server.ts` serving `/api/health` (`{"ok":true}`), static `dist/` SPA assets, and HTTP security headers (`X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Permissions-Policy`, `X-Powered-By` disabled).
3. **Centralised Usage & Cost Engine Unit Suite (Mocked Inputs)**:
   - Verified provider-specific token & cost math (OpenAI cached + reasoning tokens, Gemini cached + thoughts + tool-use tokens, Anthropic cache read/creation tokens, OpenAI/Gemini embeddings, and Tavily credits) without double counting.
   - Verified honest `Cost unavailable` handling when pricing or usage tokens or `TAVILY_USD_PER_CREDIT` are absent.
   - Verified historical snapshot immutability when `USD_TO_INR_RATE` / `TAVILY_USD_PER_CREDIT` changes between runs.
   - Verified idempotent duplicate-prevention on repeated `executionId`/`invocationId` writes.
   - Verified dashboard reconciliation (`byFeature`, `byProvider`, `byOperation` all sum strictly to `totalEstimatedCostInr` across `today`, `7d`, `30d`, `month`, and `all` filters while tracking unknown-cost executions separately).
4. **Isolation & Deletion Verification**:
   - Verified per-UID `usageStore` path confinement and cross-UID isolation, plus `deleteUserUsageStore` wiping UID A without affecting UID B.
   - Verified zero remaining Personal Memory features across `src/` and `server/`.
