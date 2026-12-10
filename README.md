# BYOK AI Harness (Bring Your Own Key)

A production-ready, security-hardened multi-LLM workspace where authenticated users bring their own **OpenAI**, **Google Gemini**, **Anthropic Claude**, and **Tavily** API keys, authorize read-only Gmail access, upload documents up to 20 MB for retrieval-augmented generation (RAG), run side-by-side **AI Evaluation Lab** comparisons, generate **Daily Briefs**, and audit exact INR API expenditure in a centralized **Usage & Cost** dashboard — or preview every screen in **Explore Demo Mode** using synthetic local data.

## Core Capabilities

- **Authentication & Guest Preview**: Firebase Authentication (`Google Sign-In`) plus a completely isolated client-side **Explore Demo Mode** (`src/lib/demoData.ts`) with synthetic data and zero live provider calls.
- **Universal Multi-LLM Chat**: Streaming responses across OpenAI, Google Gemini, and Anthropic Claude with custom instructions, mid-conversation model switching, automatic history summarization, and web/RAG/Gmail citations.
- **Server-Only BYOK Vault (`server/vault.ts`)**: Encrypts API keys and optional Gmail offline tokens using **AES-256-GCM** (`BYOK_ENCRYPTION_SECRET` or a local `0o600` key in `data/.vault-master-key`). Ciphertext envelopes (`iv`, `authTag`, `ciphertext`, `keyHint`) sync to `/users/{uid}/credentials/{provider}` in Firestore and rehydrate on restart without exposing plaintext secrets to the browser. There is **zero developer-funded API fallback** for any LLM or Tavily search call.
- **Knowledge Base & Document RAG (`server/rag/`, `server/storage/objectStore.ts`)**: Supports `.pdf`, `.docx`, and `.txt` uploads up to 20 MB (validated by MIME/extension and magic bytes). Files persist under per-UID storage (`data/objects/{uid}/` or `GCS_BUCKET_NAME`), with extracted chunks + embeddings stored under `/users/{uid}/documents/{documentId}/chunks/{chunkId}`.
- **Daily Brief & Read-Only Gmail (`server/services/dailyBrief.ts`, `server/tools/gmail.ts`)**: Summarizes emails from the trailing 24 hours via `https://www.googleapis.com/auth/gmail.readonly` (strictly separate from sign-in) with scheduled daily execution via Cloud Scheduler (`POST /api/scheduler/daily-brief`).
- **AI Evaluation Lab (`server/services/evaluation.ts`)**: Runs equivalent system instructions, prompts, optional source context, and ground-truth expectations in parallel across Model A and Model B using the user's keys, applying deterministic objective checks, ground-truth accuracy (only when valid ground truth exists), partial failure preservation, and manual preference tracking.
- **Centralised Usage & Cost Engine (`server/services/pricingRegistry.ts`, `server/services/metering.ts`, `server/services/usageStore.ts`)**:
  - Converts exact provider-reported token usage (handling cached input, reasoning/thinking tokens, embeddings, and Tavily credits without double counting) into **estimated USD and INR costs** using a versioned pricing registry and a daily cached ECB/Frankfurter USD/INR rate (or optional `USD_TO_INR_RATE` / `USD_TO_INR_EFFECTIVE_DATE`).
  - Saves immutable pricing and FX snapshots per invocation so historical costs never change when rates update.
  - Displays **`Cost unavailable`** whenever pricing, token usage, or a defensible Tavily credit rate (`TAVILY_USD_PER_CREDIT`) is missing. All displayed amounts are clearly labeled as **estimated API costs, not actual provider invoices**.
- **Full Account & Workspace Deletion**: Users can permanently erase all server vault keys, uploaded documents, RAG vectors, Daily Briefs/schedules, Evaluation Lab runs, Usage ledger records, revoke Gmail OAuth tokens, delete Firestore collections, and remove their Firebase Auth account from **Settings & API Keys**.
- **Personal Memory Removed**: Personal Memory extraction and storage are completely retired; legacy `/users/{uid}/memories` cleanup rules allow owner-only deletion of old records.

## Local Development

```bash
npm install
npm run dev
```

The server listens on `http://localhost:3000`.

## Environment Variables

Configure secrets in your deployment platform (never commit `.env` or prefix server secrets with `VITE_`):

| Variable | Required | Purpose |
| --- | --- | --- |
| `BYOK_ENCRYPTION_SECRET` | Required (Production) | Server secret deriving the AES-256-GCM master key for encrypted BYOK credentials across instances. |
| `GCS_BUCKET_NAME` | Optional | Google Cloud Storage bucket name for persistent private document uploads (`objects/{uid}/...`). |
| `ENABLE_PUBLIC_GMAIL_OAUTH` | Keep `false` | Set to `false` (default) to restrict live Gmail features to `GMAIL_TEST_USER_EMAILS` until Google OAuth Restricted Scope verification and CASA assessment are complete. |
| `GMAIL_TEST_USER_EMAILS` | Optional | Comma-separated allowlist of verified test Google accounts when `ENABLE_PUBLIC_GMAIL_OAUTH=false`. |
| `GOOGLE_OAUTH_CLIENT_ID` / `SECRET` / `REDIRECT_URI` | Optional | Enables offline refresh-token Gmail OAuth flow for scheduled Daily Briefs. |
| `SCHEDULER_SECRET` | Optional | Shared secret checked by `POST /api/scheduler/daily-brief` (`X-Scheduler-Secret` or `Authorization: Bearer`). |
| `USD_TO_INR_RATE` / `USD_TO_INR_EFFECTIVE_DATE` | Optional | Manual USD/INR reference rate override; when unset, uses the daily cached ECB/Frankfurter FX feed with static fallback labeling. |
| `TAVILY_USD_PER_CREDIT` | Optional | Explicit USD cost per Tavily credit; when unset, search credits are tracked while monetary cost stays `Cost unavailable`. |
| `PORT` | Optional | HTTP port (defaults to `3000`). |

## Gmail OAuth Restricted Scope Notice

Live public Gmail access remains disabled by default (`ENABLE_PUBLIC_GMAIL_OAUTH=false`). Before enabling public `gmail.readonly` access:
1. Complete Google Cloud OAuth verification for `https://www.googleapis.com/auth/gmail.readonly` and publish a compliant Privacy Policy & Limited Use disclosure adhering to Google API Services User Data Policy.
2. Complete any required Cloud Application Security Assessment (CASA) tier.

## Firebase Setup & Security Rules

1. Target project: `peaceful-unity-h1w5c` (database `ai-studio-aiharnessbyok-84de379e-bf9e-442a-a3b0-89980fe6f221`).
2. Add your production Cloud Run / custom domain to **Firebase Authentication -> Settings -> Authorized domains**.
3. Validate and deploy `firestore.rules` using the Firebase CLI from a project-owner/admin account:

```bash
npx eslint firestore.rules
firebase deploy --only firestore:rules
```

## Production Deployment (Google Cloud Run)

1. Build the Vite bundle:
   ```bash
   npm run build
   ```
2. Set `NODE_ENV=production`, `BYOK_ENCRYPTION_SECRET`, `ENABLE_PUBLIC_GMAIL_OAUTH=false`, and optional Cloud Run env vars (`GCS_BUCKET_NAME`, `SCHEDULER_SECRET`, etc.).
3. Run the production server (`npm run start`, executing `node server.ts`):
   ```bash
   NODE_ENV=production npm run start
   ```
   Cloud Run provides `PORT`; `server.ts` serves `/api/*` and the built `dist/` SPA with security headers enabled (`X-Content-Type-Options`, `Referrer-Policy`, `Cross-Origin-Opener-Policy`, `Permissions-Policy`).
