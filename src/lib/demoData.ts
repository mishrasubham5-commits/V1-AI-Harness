import type {
  BriefScheduleConfig,
  ChatMessage,
  CitationItem,
  Conversation,
  CrossEvalCriterionResult,
  CrossEvaluationBundle,
  CrossModelReview,
  DailyBriefReport,
  DocumentRecord,
  EvalCostStatus,
  EvalWinnerChoice,
  EvaluationModelRun,
  EvaluationPerformanceSummary,
  EvaluationResult,
  ExecutionHistoryItem,
  GmailConnectionStatus,
  GmailEmailPreview,
  KeyStatus,
  ModelPricingEntry,
  ProviderId,
  ProviderInvocationRecord,
  ReconciledSpendBucket,
  ServerConfigStatus,
  UsageDashboardRange,
  UsageDashboardSummary,
  UsageFeature,
  UsageLogRecord,
  UsageOperation,
  UsageProviderId,
  UserPreferences,
  VaultKeyId,
  WebSearchMode,
} from '../types/workspace';

export const DEMO_UID = 'demo_guest_workspace';

export const DEMO_PROFILE = {
  uid: DEMO_UID,
  email: 'demo@ai-harness.local',
  displayName: 'Guest Explorer (Demo)',
  defaultProvider: 'gemini' as ProviderId,
  defaultModel: 'gemini-4-hydrogen',
  theme: 'dark' as const,
};

export const DEMO_PREFERENCES: UserPreferences = {
  ownerId: DEMO_UID,
  aiRole: 'Principal full-stack systems engineer and technical reviewer',
  aboutYou:
    'Evaluating the BYOK AI Harness with synthetic sample data (no live API calls or personal data).',
  communicationStyle: 'Direct, structured, and analytical. Lead with clear recommendations.',
  responseFormat: 'Use markdown tables for comparisons and cite synthetic sources inline.',
  additionalInstructions: 'Keep responses concise and list action items clearly.',
};

export const DEMO_CONFIG_STATUS: ServerConfigStatus = {
  tavilyConfigured: true,
  persistentEncryptionSecret: true,
  envEncryptionSecretConfigured: true,
  gmailConfigured: true,
  gmailStatus: 'demo_mode',
  gmailPublicOAuthEnabled: false,
  gmailLiveAccessAllowed: true,
  gmailAccessReason: 'Explore Demo displays synthetic Gmail fixtures without live OAuth calls.',
  offlineOAuthConfigured: false,
  schedulerConfigured: false,
};

export const DEMO_KEY_STATUSES: Record<VaultKeyId, KeyStatus> = {
  openai: {
    provider: 'openai',
    status: 'connected',
    keyHint: '••••demo',
    errorMessage: '',
    updatedAt: '2026-12-01T10:00:00.000Z',
  },
  gemini: {
    provider: 'gemini',
    status: 'connected',
    keyHint: '••••demo',
    errorMessage: '',
    updatedAt: '2026-12-01T10:00:00.000Z',
  },
  anthropic: {
    provider: 'anthropic',
    status: 'connected',
    keyHint: '••••demo',
    errorMessage: '',
    updatedAt: '2026-12-01T10:00:00.000Z',
  },
  tavily: {
    provider: 'tavily',
    status: 'connected',
    keyHint: '••••demo',
    errorMessage: '',
    updatedAt: '2026-12-01T10:00:00.000Z',
  },
};

export const DEMO_GMAIL_STATUS: GmailConnectionStatus = {
  connected: true,
  email: 'maya.lin@demo-workspace.local',
  authMethod: 'oauth',
  hasOfflineRefresh: true,
  scopes: ['https://www.googleapis.com/auth/gmail.readonly'],
  errorMessage: '',
  updatedAt: '2026-12-01T10:00:00.000Z',
};

export const DEMO_GMAIL_EMAILS: GmailEmailPreview[] = [
  {
    id: 'demo_mail_1',
    threadId: 'demo_thread_1',
    subject: 'Q4 Security & Vault Architecture Sign-off (Synthetic)',
    from: 'security-team@demo-corp.local',
    date: 'Today · 06:42',
    snippet: 'AES-256-GCM credential envelopes and per-UID Firestore isolation passed all checks.',
    bodyText:
      'Team — the persistent AES-256-GCM credential envelope audit passed. Confirm Q4 rollout owner by Dec 10 and upload the final vendor checklist PDF.',
    isUnread: true,
  },
  {
    id: 'demo_mail_2',
    threadId: 'demo_thread_2',
    subject: 'Payment Alert: AWS Cloud Billing Charged INR 4,250.00 (Synthetic)',
    from: 'billing@demo-cloud.local',
    date: 'Yesterday · 19:15',
    snippet: 'Receipt #INV-9981 for monthly compute cluster usage.',
    bodyText: 'Your card ending 4412 was charged INR 4,250.00 for Invoice INV-9981.',
    isUnread: true,
  },
  {
    id: 'demo_mail_3',
    threadId: 'demo_thread_3',
    subject: 'Refund Processed: Cloud Sandbox Credit INR 750.00 (Synthetic)',
    from: 'refunds@demo-cloud.local',
    date: 'Yesterday · 20:05',
    snippet: 'A refund of INR 750.00 has been initiated to your original payment method.',
    bodyText: 'Refund Reference REF-3021 for INR 750.00 has been processed.',
    isUnread: false,
  },
  {
    id: 'demo_mail_4',
    threadId: 'demo_thread_4',
    subject: 'Staff AI Systems Engineer — Interview Scheduling (Synthetic)',
    from: 'recruiting@demo-labs.local',
    date: 'Yesterday · 15:30',
    snippet: 'Following up on your systems architecture conversation—share availability for Thursday.',
    bodyText: 'Hi Maya, we would love to schedule the final systems panel for Thursday at 3:00 PM IST.',
    isUnread: true,
  },
];

const nowMs = Date.now();

export const DEMO_DOCUMENTS: DocumentRecord[] = [
  {
    id: 'demo_doc_arch',
    ownerId: DEMO_UID,
    name: 'Q3_AI_Strategy_Memo.pdf',
    fileType: 'pdf',
    sizeBytes: 1_468_006,
    scope: 'permanent',
    conversationId: '',
    status: 'indexed',
    chunkCount: 18,
    pageCount: 6,
    errorMessage: '',
    indexMode: 'lexical',
    createdAt: nowMs - 3_600_000,
    updatedAt: nowMs - 3_600_000,
  },
  {
    id: 'demo_doc_sla',
    ownerId: DEMO_UID,
    name: 'Vendor_SLA_Checklist.docx',
    fileType: 'docx',
    sizeBytes: 839_680,
    scope: 'permanent',
    conversationId: '',
    status: 'indexed',
    chunkCount: 11,
    pageCount: 4,
    errorMessage: '',
    indexMode: 'lexical',
    createdAt: nowMs - 86_400_000,
    updatedAt: nowMs - 86_400_000,
  },
];

export const DEMO_CONVERSATIONS: Conversation[] = [
  {
    id: 'demo_conv_1',
    ownerId: DEMO_UID,
    title: 'Q3 AI Strategy & Model Comparison',
    provider: 'gemini',
    model: 'gemini-4-hydrogen',
    summary: '',
    summaryUpToMessageCount: 0,
    messageCount: 2,
    createdAt: nowMs - 1_800_000,
    updatedAt: nowMs - 1_800_000,
  },
  {
    id: 'demo_conv_2',
    ownerId: DEMO_UID,
    title: 'Vendor SLA & Inbox Action Items',
    provider: 'openai',
    model: 'gpt-4o',
    summary: '',
    summaryUpToMessageCount: 0,
    messageCount: 2,
    createdAt: nowMs - 90_000_000,
    updatedAt: nowMs - 90_000_000,
  },
];

export const DEMO_MESSAGES_BY_CONV: Record<string, ChatMessage[]> = {
  demo_conv_1: [
    {
      id: 'demo_msg_1',
      ownerId: DEMO_UID,
      conversationId: 'demo_conv_1',
      role: 'user',
      content: 'Compare Gemini 4 Hydrogen and GPT-4o based on our Q3 AI Strategy Memo.',
      provider: 'user',
      model: 'user',
      toolsUsed: [],
      citations: [],
      attachments: [],
      tokenCount: 0,
      latencyMs: 0,
      createdAt: nowMs - 1_800_000,
    },
    {
      id: 'demo_msg_2',
      ownerId: DEMO_UID,
      conversationId: 'demo_conv_1',
      role: 'assistant',
      content: `_[Synthetic Demo Response — no live LLM or external API calls were made]_

Based on **Q3_AI_Strategy_Memo.pdf**, here is how the two default workspace models compare for your BYOK routing:

| Dimension | Gemini 4 Hydrogen | GPT-4o |
| --- | --- | --- |
| Best Use Case | Fast synthesis, RAG grounding, daily chat | Deep multimodal code & structured extraction |
| Tool Calling | Automatic Web + Gmail + Doc RAG | Automatic Web + Gmail + Doc RAG |
| Key Custody | User AES-256-GCM encrypted key | User AES-256-GCM encrypted key |

**Recommendation:** Use **Gemini 4 Hydrogen** as the fast default for document synthesis and switch to **GPT-4o** or **Gemini 4 Neon** directly from the model dropdown whenever deeper reasoning is needed.`,
      provider: 'gemini',
      model: 'gemini-4-hydrogen',
      toolsUsed: ['Knowledge Base RAG'],
      citations: [
        {
          id: 'doc1',
          type: 'document',
          title: 'Q3_AI_Strategy_Memo.pdf',
          source: 'Page 2',
        },
      ],
      attachments: [],
      tokenCount: 0,
      totalTokens: null,
      tokenSource: 'unavailable',
      estimatedCostInr: null,
      costAvailable: false,
      executedAtIso: new Date(nowMs - 1_795_000).toISOString(),
      latencyMs: 640,
      createdAt: nowMs - 1_795_000,
    },
  ],
  demo_conv_2: [
    {
      id: 'demo_msg_3',
      ownerId: DEMO_UID,
      conversationId: 'demo_conv_2',
      role: 'user',
      content: 'Check my unread demo emails and summarize the Vendor SLA action items.',
      provider: 'user',
      model: 'user',
      toolsUsed: [],
      citations: [],
      attachments: [],
      tokenCount: 0,
      latencyMs: 0,
      createdAt: nowMs - 90_000_000,
    },
    {
      id: 'demo_msg_4',
      ownerId: DEMO_UID,
      conversationId: 'demo_conv_2',
      role: 'assistant',
      content: `_[Synthetic Demo Response — simulated inbox & document context]_

### Action Items
1. **Security & Vault Sign-off:** Confirm Q4 rollout owner with Security Team (reported unread today).
2. **Vendor SLA Renewal (Due Friday):** Verify Section 4.2 in \`Vendor_SLA_Checklist.docx\` confirms **99.95% uptime** and **SOC 2 Type II** coverage.`,
      provider: 'openai',
      model: 'gpt-4o',
      toolsUsed: ['Gmail Read-Only', 'Knowledge Base RAG'],
      citations: [
        {
          id: 'mail1',
          type: 'gmail',
          title: 'Vendor SLA Renewal — Due Friday (Synthetic)',
          source: 'procurement@demo-corp.local',
        },
        {
          id: 'doc2',
          type: 'document',
          title: 'Vendor_SLA_Checklist.docx',
          source: 'Section 4.2',
        },
      ],
      attachments: [],
      tokenCount: 0,
      totalTokens: null,
      tokenSource: 'unavailable',
      estimatedCostInr: null,
      costAvailable: false,
      executedAtIso: new Date(nowMs - 89_995_000).toISOString(),
      latencyMs: 520,
      createdAt: nowMs - 89_995_000,
    },
  ],
};

export const DEMO_BRIEF_SCHEDULE: BriefScheduleConfig = {
  uid: DEMO_UID,
  ownerId: DEMO_UID,
  enabled: true,
  timeHHMM: '07:00',
  timezone: 'Asia/Kolkata',
  recurringConsent: true,
  consentAtIso: '2026-12-01T01:30:00.000Z',
  defaultProvider: 'gemini',
  defaultModel: 'gemini-4-hydrogen',
  lastRunDate: '2026-12-08',
  lastStatus: 'ready',
  lastError: '',
};

export const DEMO_DAILY_BRIEFS: DailyBriefReport[] = [
  {
    id: 'brief_2026-12-08',
    ownerId: DEMO_UID,
    briefDate: '2026-12-08',
    timezone: 'Asia/Kolkata',
    title: 'Daily Brief — 2026-12-08 (Synthetic Demo)',
    status: 'ready',
    kpis: {
      totalEmails: 8,
      importantEmails: 2,
      requiredActions: 2,
      detectedPayments: 3,
    },
    executiveSummary:
      'Reviewed 8 synthetic emails from the previous 24 hours (1 OTP verification message excluded automatically). Highlights include a Q4 security sign-off action item due Dec 10, one deduplicated cloud billing payment alongside an INR 750 credit refund, an insurance policy renewal notice, and an engineering panel invitation.',
    importantEmails: [
      {
        title: 'Q4 Security & Vault Architecture Sign-off',
        summary: 'AES-256-GCM envelope checks passed; Q4 rollout owner confirmation and checklist PDF upload requested.',
        importance: 'high',
        requiredAction: 'Confirm Q4 rollout owner and upload signed vendor checklist',
        deadline: 'Dec 10, 2026',
        reference: {
          messageId: 'demo_mail_1',
          subject: 'Q4 Security & Vault Architecture Sign-off (Synthetic)',
          from: 'security-team@demo-corp.local',
          date: 'Today · 06:42',
        },
      },
      {
        title: 'Health Insurance Policy Annual Renewal Notice',
        summary: 'Upcoming policy renewal invoice issued for Policy #HLT-8821.',
        importance: 'medium',
        requiredAction: 'Verify coverage limits before auto-debit',
        deadline: 'Dec 14, 2026',
        reference: {
          messageId: 'demo_mail_ins_1',
          subject: 'Annual Policy Renewal Notice #HLT-8821 (Synthetic)',
          from: 'renewals@demo-insure.local',
          date: 'Yesterday · 18:10',
        },
      },
    ],
    financialUpdates: {
      disclaimer: 'Email-derived, not verified bank transactions',
      payments: [
        {
          kind: 'payment',
          merchant: 'Demo Cloud Compute',
          amount: 4250,
          currency: 'INR',
          dateLabel: 'Yesterday · 19:15',
          statusNote: 'Duplicate card-alert notification merged into 1 entry',
          referenceId: 'inv-9981',
          duplicateCount: 2,
          duplicateMessageIds: ['demo_mail_2', 'demo_mail_2_dup'],
          reference: {
            messageId: 'demo_mail_2',
            subject: 'Payment Alert: AWS Cloud Billing Charged INR 4,250.00 (Synthetic)',
            from: 'billing@demo-cloud.local',
            date: 'Yesterday · 19:15',
          },
        },
      ],
      refunds: [
        {
          kind: 'refund',
          merchant: 'Demo Cloud Sandbox Credit',
          amount: 750,
          currency: 'INR',
          dateLabel: 'Yesterday · 20:05',
          statusNote: 'Refund initiated to original payment method',
          referenceId: 'ref-3021',
          duplicateCount: 1,
          duplicateMessageIds: ['demo_mail_3'],
          reference: {
            messageId: 'demo_mail_3',
            subject: 'Refund Processed: Cloud Sandbox Credit INR 750.00 (Synthetic)',
            from: 'refunds@demo-cloud.local',
            date: 'Yesterday · 20:05',
          },
        },
      ],
      insurance: [
        {
          kind: 'insurance',
          merchant: 'Demo Health Assurance',
          amount: 12400,
          currency: 'INR',
          dateLabel: 'Dec 14, 2026 (Due)',
          statusNote: 'Annual renewal premium notice',
          referenceId: 'hlt-8821',
          duplicateCount: 1,
          duplicateMessageIds: ['demo_mail_ins_1'],
          reference: {
            messageId: 'demo_mail_ins_1',
            subject: 'Annual Policy Renewal Notice #HLT-8821 (Synthetic)',
            from: 'renewals@demo-insure.local',
            date: 'Yesterday · 18:10',
          },
        },
      ],
      subscriptions: [
        {
          kind: 'subscription',
          merchant: 'GitHub Pro Workspace',
          amount: 10,
          currency: 'USD',
          dateLabel: 'Yesterday · 12:00',
          statusNote: 'Monthly developer plan renewal',
          referenceId: 'gh-sub-11',
          duplicateCount: 1,
          duplicateMessageIds: ['demo_mail_sub_1'],
          reference: {
            messageId: 'demo_mail_sub_1',
            subject: 'GitHub Pro Monthly Receipt $10.00 (Synthetic)',
            from: 'noreply@demo-github.local',
            date: 'Yesterday · 12:00',
          },
        },
      ],
      totalsByCurrency: [
        {
          currency: 'INR',
          paymentsTotal: 4250,
          refundsTotal: 750,
          insuranceTotal: 12400,
          subscriptionsTotal: 0,
          netOutflow: 15900,
        },
        {
          currency: 'USD',
          paymentsTotal: 0,
          refundsTotal: 0,
          insuranceTotal: 0,
          subscriptionsTotal: 10,
          netOutflow: 10,
        },
      ],
      deduplicatedDuplicatesCount: 1,
    },
    careerOpportunities: [
      {
        organization: 'Demo AI Labs',
        roleOrTopic: 'Staff AI Systems Engineer — Final Panel',
        summary: 'Recruiting coordinator asked for availability for a 60-minute systems architecture panel.',
        nextStep: 'Reply with Thursday afternoon interview slots',
        reference: {
          messageId: 'demo_mail_4',
          subject: 'Staff AI Systems Engineer — Interview Scheduling (Synthetic)',
          from: 'recruiting@demo-labs.local',
          date: 'Yesterday · 15:30',
        },
      },
    ],
    upcomingEvents: [
      {
        title: 'Q4 Security Rollout Sign-off Deadline',
        whenLabel: 'Dec 10, 2026',
        category: 'deadline',
        summary: 'Confirm rollout owner and attach checklist PDF.',
        reference: {
          messageId: 'demo_mail_1',
          subject: 'Q4 Security & Vault Architecture Sign-off (Synthetic)',
          from: 'security-team@demo-corp.local',
          date: 'Today · 06:42',
        },
      },
      {
        title: 'Staff AI Systems Engineer Panel Slot',
        whenLabel: 'Thu · 3:00 PM IST (Proposed)',
        category: 'meeting',
        summary: 'Proposed final systems engineering panel.',
        reference: {
          messageId: 'demo_mail_4',
          subject: 'Staff AI Systems Engineer — Interview Scheduling (Synthetic)',
          from: 'recruiting@demo-labs.local',
          date: 'Yesterday · 15:30',
        },
      },
    ],
    categories: [
      { category: 'Security & Work', count: 2, unreadCount: 1 },
      { category: 'Financial & Billing', count: 4, unreadCount: 1 },
      { category: 'Career & Recruiting', count: 1, unreadCount: 1 },
      { category: 'Subscriptions', count: 1, unreadCount: 0 },
    ],
    skippedEmails: [
      {
        id: 'demo_mail_otp_1',
        subject: 'Your one-time verification code is ****** (Synthetic)',
        from: 'security@demo-bank.local',
        date: 'Today · 05:12',
        reason: 'otp_or_verification',
        detail: 'Excluded one-time passcode (OTP) or 2FA verification email.',
      },
    ],
    skippedCount: 1,
    emailsAnalysed: 8,
    provider: 'gemini',
    model: 'gemini-4-hydrogen',
    executedAtIso: '2026-12-08T01:30:04.000Z',
    latencyMs: 2450,
    inputTokens: 1620,
    outputTokens: 480,
    totalTokens: 2100,
    tokenCount: 2100,
    tokenSource: 'unavailable',
    estimatedCostUsd: null,
    estimatedCostInr: null,
    costAvailable: false,
    summaryMarkdown: 'Synthetic Daily Brief preview for 2026-12-08.',
    topics: ['Action Items', 'Payments', 'Refunds', 'Insurance', 'Subscriptions', 'Career', 'Deadlines'],
    sourceCount: 8,
  },
  {
    id: 'brief_2026-12-07',
    ownerId: DEMO_UID,
    briefDate: '2026-12-07',
    timezone: 'Asia/Kolkata',
    title: 'Daily Brief — 2026-12-07 (Synthetic Demo)',
    status: 'no_emails',
    kpis: {
      totalEmails: 0,
      importantEmails: 0,
      requiredActions: 0,
      detectedPayments: 0,
    },
    executiveSummary:
      'No eligible non-OTP, non-spam emails arrived in the previous 24 hours (2 automated OTP messages were excluded). No LLM call was invoked.',
    importantEmails: [],
    financialUpdates: {
      disclaimer: 'Email-derived, not verified bank transactions',
      payments: [],
      refunds: [],
      insurance: [],
      subscriptions: [],
      totalsByCurrency: [],
      deduplicatedDuplicatesCount: 0,
    },
    careerOpportunities: [],
    upcomingEvents: [],
    categories: [],
    skippedEmails: [
      {
        id: 'demo_mail_otp_2',
        subject: 'Sign-in verification code (Synthetic)',
        from: 'auth@demo-cloud.local',
        date: 'Dec 7 · 04:18',
        reason: 'otp_or_verification',
        detail: 'Excluded one-time passcode (OTP) or 2FA verification email.',
      },
    ],
    skippedCount: 1,
    emailsAnalysed: 0,
    provider: 'system',
    model: 'none (0 eligible emails)',
    executedAtIso: '2026-12-07T01:30:01.000Z',
    latencyMs: 0,
    inputTokens: null,
    outputTokens: null,
    totalTokens: null,
    tokenCount: 0,
    tokenSource: 'unavailable',
    estimatedCostUsd: null,
    estimatedCostInr: null,
    costAvailable: false,
    summaryMarkdown: '0 eligible emails — LLM skipped.',
    topics: [],
    sourceCount: 0,
  },
];

function buildDemoPerformanceSummary(
  openaiRun: EvaluationModelRun,
  geminiRun: EvaluationModelRun,
  crossEvaluation: CrossEvaluationBundle | null
): EvaluationPerformanceSummary {
  const fasterModel: EvalWinnerChoice =
    openaiRun.latencyMs < geminiRun.latencyMs
      ? 'openai'
      : geminiRun.latencyMs < openaiRun.latencyMs
        ? 'gemini'
        : 'tie';

  const lowerCostModel: EvalWinnerChoice =
    openaiRun.estimatedCostInr !== null && geminiRun.estimatedCostInr !== null
      ? openaiRun.estimatedCostInr < geminiRun.estimatedCostInr
        ? 'openai'
        : geminiRun.estimatedCostInr < openaiRun.estimatedCostInr
          ? 'gemini'
          : 'tie'
      : 'none';

  const moreTokenEfficientModel: EvalWinnerChoice =
    openaiRun.totalTokens !== null && geminiRun.totalTokens !== null
      ? openaiRun.totalTokens < geminiRun.totalTokens
        ? 'openai'
        : geminiRun.totalTokens < openaiRun.totalTokens
          ? 'gemini'
          : 'tie'
      : 'none';

  let higherPeerReviewModel: EvalWinnerChoice = 'none';
  let peerReviewComparable = false;
  let peerReviewComparisonNote = 'Run Cross-Evaluate Responses to generate peer-review scores.';

  if (crossEvaluation) {
    const sOpenAi = crossEvaluation.reviewOfOpenAi.overallScoreOutOf10;
    const sGemini = crossEvaluation.reviewOfGemini.overallScoreOutOf10;
    if (sOpenAi !== null && sGemini !== null) {
      peerReviewComparable = true;
      higherPeerReviewModel =
        sOpenAi > sGemini ? 'openai' : sGemini > sOpenAi ? 'gemini' : 'tie';
      peerReviewComparisonNote =
        'Comparable across shared scored criteria (AI peer-review assessment, not verified accuracy).';
    }
  }

  const comparisonCostUsd =
    openaiRun.estimatedCostUsd !== null && geminiRun.estimatedCostUsd !== null
      ? Number((openaiRun.estimatedCostUsd + geminiRun.estimatedCostUsd).toFixed(10))
      : null;
  const comparisonCostInr =
    openaiRun.estimatedCostInr !== null && geminiRun.estimatedCostInr !== null
      ? Number((openaiRun.estimatedCostInr + geminiRun.estimatedCostInr).toFixed(8))
      : null;
  const comparisonCostStatus: EvalCostStatus = comparisonCostInr !== null ? 'known' : 'unavailable';

  const geminiReviewCostUsd = crossEvaluation?.reviewOfOpenAi.estimatedCostUsd ?? null;
  const geminiReviewCostInr = crossEvaluation?.reviewOfOpenAi.estimatedCostInr ?? null;
  const openaiReviewCostUsd = crossEvaluation?.reviewOfGemini.estimatedCostUsd ?? null;
  const openaiReviewCostInr = crossEvaluation?.reviewOfGemini.estimatedCostInr ?? null;

  const crossEvalCostUsd =
    geminiReviewCostUsd !== null && openaiReviewCostUsd !== null
      ? Number((geminiReviewCostUsd + openaiReviewCostUsd).toFixed(10))
      : null;
  const crossEvalCostInr =
    geminiReviewCostInr !== null && openaiReviewCostInr !== null
      ? Number((geminiReviewCostInr + openaiReviewCostInr).toFixed(8))
      : null;
  const crossEvalCostStatus: EvalCostStatus = crossEvalCostInr !== null ? 'known' : 'unavailable';

  const totalTokensConsumed =
    (openaiRun.totalTokens ?? 0) +
    (geminiRun.totalTokens ?? 0) +
    (crossEvaluation?.reviewOfOpenAi.totalTokens ?? 0) +
    (crossEvaluation?.reviewOfGemini.totalTokens ?? 0);

  const totalCostUsd =
    comparisonCostUsd !== null
      ? Number((comparisonCostUsd + (crossEvalCostUsd ?? 0)).toFixed(10))
      : null;
  const totalCostInr =
    comparisonCostInr !== null
      ? Number((comparisonCostInr + (crossEvalCostInr ?? 0)).toFixed(8))
      : null;
  const totalCostStatus: EvalCostStatus = totalCostInr !== null ? 'known' : 'unavailable';

  return {
    fasterModel,
    lowerCostModel,
    moreTokenEfficientModel,
    higherPeerReviewModel,
    peerReviewComparable,
    peerReviewComparisonNote,
    openaiComparisonCostInr: openaiRun.estimatedCostInr,
    openaiComparisonCostUsd: openaiRun.estimatedCostUsd,
    geminiComparisonCostInr: geminiRun.estimatedCostInr,
    geminiComparisonCostUsd: geminiRun.estimatedCostUsd,
    comparisonCostInr,
    comparisonCostUsd,
    comparisonCostStatus,
    geminiReviewCostInr,
    openaiReviewCostInr,
    crossEvalCostInr,
    crossEvalCostUsd,
    crossEvalCostStatus,
    totalTokensConsumed,
    totalTokensPartial: false,
    totalCostInr,
    totalCostUsd,
    totalCostStatus,
  };
}

const demoOpenAiRun: EvaluationModelRun = {
  provider: 'openai',
  model: 'gpt-4o-mini',
  status: 'success',
  responseText: `### Webhook Idempotency Strategy
1. **Idempotency Key Header:** Require a unique UUID per event (\`X-Event-Id\`) and store it in a unique database constraint or atomic Redis \`SET NX EX\` key before dispatching work.
2. **State Machine:** Track status as \`pending -> processing -> completed\` so duplicate concurrent retries return HTTP \`202\` or the cached \`200\` outcome instead of executing side effects twice.
3. **Dead-Letter Replay:** Persist payload hashes alongside timestamps to reject stale replays while keeping transient failures retryable.`,
  errorMessage: '',
  executedAtIso: '2026-12-08T04:15:00.000Z',
  latencyMs: 910,
  inputTokens: 118,
  outputTokens: 142,
  totalTokens: 260,
  tokenCount: 260,
  tokenSource: 'reported',
  estimatedCostUsd: 0.0001029,
  estimatedCostInr: 0.00879795,
  costAvailable: true,
  wordCount: 74,
};

const demoGeminiRun: EvaluationModelRun = {
  provider: 'gemini',
  model: 'gemini-4-hydrogen',
  status: 'success',
  responseText: `### Preventing Duplicate Webhook Processing
- **Unique Event Deduplication:** Persist each provider \`event_id\` in a primary-key table inside the same database transaction as the business mutation.
- **Fast Acknowledge Pattern:** Validate signature headers immediately, enqueue the event ID idempotently, and return \`200 OK\` within 2 seconds to avoid provider retry storms.
- **Verification & Observability:** Log duplicate suppression counts separately from hard failures.`,
  errorMessage: '',
  executedAtIso: '2026-12-08T04:15:00.000Z',
  latencyMs: 690,
  inputTokens: 118,
  outputTokens: 116,
  totalTokens: 234,
  tokenCount: 234,
  tokenSource: 'reported',
  estimatedCostUsd: 0.0000873,
  estimatedCostInr: 0.00746415,
  costAvailable: true,
  wordCount: 63,
};

function buildDemoCrossReview(params: {
  reviewerProvider: 'openai' | 'gemini';
  reviewerModel: string;
  targetProvider: 'openai' | 'gemini';
  targetModel: string;
  criteria: CrossEvalCriterionResult[];
  strengths: string[];
  weaknesses: string[];
  summary: string;
  latencyMs: number;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
  costInr: number;
}): CrossModelReview {
  const scored = params.criteria.filter((c) => c.status === 'scored' && c.score !== null);
  const overallScoreOutOf10 =
    scored.length > 0
      ? Number((scored.reduce((acc, c) => acc + (c.score as number), 0) / scored.length).toFixed(2))
      : null;

  return {
    reviewerProvider: params.reviewerProvider,
    reviewerModel: params.reviewerModel,
    targetProvider: params.targetProvider,
    targetModel: params.targetModel,
    status: 'success',
    errorMessage: '',
    executedAtIso: new Date().toISOString(),
    latencyMs: params.latencyMs,
    inputTokens: params.inputTokens,
    outputTokens: params.outputTokens,
    totalTokens: params.inputTokens + params.outputTokens,
    tokenSource: 'reported',
    estimatedCostUsd: params.costUsd,
    estimatedCostInr: params.costInr,
    costAvailable: true,
    criteria: params.criteria,
    overallScoreOutOf10,
    scoredCriteriaCount: scored.length,
    unverifiableCriteriaCount: params.criteria.length - scored.length,
    strengths: params.strengths,
    weaknesses: params.weaknesses,
    summary: params.summary,
    assessmentNotice: 'AI peer-review assessment — not verified accuracy.',
  };
}

const demoCrossEvalBundle: CrossEvaluationBundle = {
  executedAtIso: '2026-12-08T04:16:10.000Z',
  reviewOfOpenAi: buildDemoCrossReview({
    reviewerProvider: 'gemini',
    reviewerModel: demoGeminiRun.model,
    targetProvider: 'openai',
    targetModel: demoOpenAiRun.model,
    criteria: [
      { key: 'correctness', label: 'Correctness', status: 'scored', score: 9.0, note: 'Accurately describes atomic deduplication keys and state transitions.' },
      { key: 'relevance', label: 'Relevance', status: 'scored', score: 9.2, note: 'Directly addresses concurrency, retries, and replay safety.' },
      { key: 'clarity', label: 'Clarity', status: 'scored', score: 8.8, note: 'Well-organized numbered sections with concrete HTTP semantics.' },
      { key: 'completeness', label: 'Completeness', status: 'scored', score: 8.5, note: 'Covers key storage, state machine, and replay checks; lacks TTL tuning specifics.' },
      { key: 'instruction_following', label: 'Instruction following', status: 'scored', score: 9.0, note: 'Concise and directly answers the architecture prompt.' },
    ],
    strengths: [
      'Explicitly separates concurrent in-flight retries from completed replays.',
      'Mentions both unique database constraints and atomic Redis SET NX.',
    ],
    weaknesses: [
      'Does not mention webhook HMAC signature verification before queueing.',
    ],
    summary: 'Strong, implementation-ready idempotency architecture with clear concurrency handling.',
    latencyMs: 780,
    inputTokens: 295,
    outputTokens: 155,
    costUsd: 0.00013725,
    costInr: 0.01173488,
  }),
  reviewOfGemini: buildDemoCrossReview({
    reviewerProvider: 'openai',
    reviewerModel: demoOpenAiRun.model,
    targetProvider: 'gemini',
    targetModel: demoGeminiRun.model,
    criteria: [
      { key: 'correctness', label: 'Correctness', status: 'scored', score: 8.8, note: 'Transactional event_id primary key is a sound single-DB pattern.' },
      { key: 'relevance', label: 'Relevance', status: 'scored', score: 9.0, note: 'Directly targets duplicate webhook prevention.' },
      { key: 'clarity', label: 'Clarity', status: 'scored', score: 9.1, note: 'Tight, scannable bullet points.' },
      { key: 'completeness', label: 'Completeness', status: 'scored', score: 8.0, note: 'Includes signature verification but omits stale timestamp window guidance.' },
      { key: 'instruction_following', label: 'Instruction following', status: 'scored', score: 9.0, note: 'Adheres cleanly to the prompt.' },
    ],
    strengths: [
      'Highlights transactional persistence alongside the business write.',
      'Emphasizes fast 200 OK acknowledgement and signature verification.',
    ],
    weaknesses: [
      'Less detail on concurrent race-condition locking when offloading to a queue.',
    ],
    summary: 'Concise, accurate overview that prioritizes transactional safety and webhook timeouts.',
    latencyMs: 840,
    inputTokens: 282,
    outputTokens: 148,
    costUsd: 0.0001311,
    costInr: 0.01120905,
  }),
};

export const DEMO_EVALUATIONS: EvaluationResult[] = [
  {
    id: 'demo_eval_1',
    ownerId: DEMO_UID,
    title: 'Design a resilient webhook idempotency strategy for payment callbacks',
    promptText: 'Design a resilient webhook idempotency strategy for payment callbacks that handles concurrent retries safely.',
    openaiRun: demoOpenAiRun,
    geminiRun: demoGeminiRun,
    crossEvaluation: demoCrossEvalBundle,
    summary: buildDemoPerformanceSummary(demoOpenAiRun, demoGeminiRun, demoCrossEvalBundle),
    executedAtIso: '2026-12-08T04:15:00.000Z',
    createdAtIso: '2026-12-08T04:15:00.000Z',
    updatedAtIso: '2026-12-08T04:16:10.000Z',
  },
];

export const DEMO_USAGE_LOGS: UsageLogRecord[] = [
  {
    id: 'demo_usage_1',
    ownerId: DEMO_UID,
    action: 'chat',
    provider: 'gemini',
    model: 'gemini-4-hydrogen',
    status: 'success',
    tokenCount: 164,
    latencyMs: 640,
    toolsUsed: ['Knowledge Base RAG'],
    errorMessage: '',
  },
];

export function generateDemoChatReply(params: {
  prompt: string;
  provider: ProviderId;
  model: string;
  webSearchMode: WebSearchMode;
  gmailRequested: boolean;
  docs: DocumentRecord[];
}): {
  fullText: string;
  toolsUsed: string[];
  citations: CitationItem[];
  tokenCount: number;
  latencyMs: number;
} {
  const lower = params.prompt.toLowerCase();
  const toolsUsed: string[] = [];
  const citations: CitationItem[] = [];

  const asksEmail =
    params.gmailRequested || /\b(email|gmail|inbox|unread|thread|procurement|security|payment|refund)\b/i.test(lower);
  const asksWeb =
    params.webSearchMode === 'on' ||
    (params.webSearchMode === 'auto' &&
      /\b(news|recent|today|latest|headline|current|weather|market)\b/i.test(lower));
  const asksDocs =
    params.docs.length > 0 &&
    (/\b(pdf|doc|document|memo|sla|file|summarize|knowledge|contract)\b/i.test(lower) || !asksWeb);

  const sections: string[] = [
    `_[Explore Demo Mode: synthetic response generated locally using ${params.model} (${params.provider}) with zero external API calls.]_`,
  ];

  if (asksDocs && params.docs.length > 0) {
    toolsUsed.push('Knowledge Base RAG');
    const firstDoc = params.docs[0];
    citations.push({
      id: 'doc_demo',
      type: 'document',
      title: firstDoc.name,
      source: 'Section 1 (Synthetic)',
    });
    sections.push(
      `### Document Grounding\nReferenced **${firstDoc.name}** (${firstDoc.chunkCount} synthetic chunks): key deliverables prioritize strict per-user data isolation, persistent AES-256-GCM credential envelopes, and multi-provider BYOK routing.`
    );
  }

  if (asksEmail) {
    toolsUsed.push('Gmail Read-Only');
    citations.push({
      id: 'mail_demo',
      type: 'gmail',
      title: DEMO_GMAIL_EMAILS[0].subject,
      source: DEMO_GMAIL_EMAILS[0].from,
    });
    sections.push(
      `### Synthetic Inbox Summary\n- **${DEMO_GMAIL_EMAILS[0].subject}**: ${DEMO_GMAIL_EMAILS[0].snippet}\n- **${DEMO_GMAIL_EMAILS[1].subject}**: ${DEMO_GMAIL_EMAILS[1].snippet}`
    );
  }

  if (asksWeb) {
    toolsUsed.push('Tavily Web Search');
    citations.push({
      id: '1',
      type: 'web',
      title: 'Synthetic Industry Digest (Demo Search Result)',
      source: 'https://example.com/demo-web-digest',
    });
    sections.push(
      `### Synthetic Web Context [1]\nIn live signed-in mode, **Web: Auto** automatically queries Tavily with your own key for recent headlines and real-time sources.`
    );
  }

  if (toolsUsed.length === 0) {
    sections.push(
      `You asked: **"${params.prompt.slice(0, 160)}"**\n\nSign in with Google anytime to save real conversations to Firestore, encrypt your own OpenAI/Gemini/Tavily keys, and upload real PDFs up to 20 MB.`
    );
  }

  const fullText = sections.join('\n\n');
  return {
    fullText,
    toolsUsed,
    citations,
    tokenCount: 0,
    latencyMs: 420,
  };
}

export function generateDemoEvaluationComparison(params: {
  openaiModel: string;
  geminiModel: string;
  promptText: string;
}): EvaluationResult {
  const nowIso = new Date().toISOString();
  const cleanPrompt = params.promptText.trim();
  const title = cleanPrompt.length > 72 ? `${cleanPrompt.slice(0, 69)}...` : cleanPrompt || 'OpenAI vs Gemini Comparison';

  const openaiResp = `[Explore Demo — ${params.openaiModel}]\n\nStructured analysis for: **"${cleanPrompt.slice(0, 120)}"**\n\n1. **Core Takeaway:** Prioritizes explicit edge-case handling, deterministic interfaces, and clear operational steps.\n2. **Trade-offs:** Slightly higher verbosity in exchange for defensive validation rules.\n3. **Next Action:** Verify assumptions against your runtime environment.`;
  const geminiResp = `[Explore Demo — ${params.geminiModel}]\n\nConcise response for: **"${cleanPrompt.slice(0, 120)}"**\n\n- **Direct Answer:** Focuses on low-latency execution, straightforward data flow, and minimal boilerplate.\n- **Key Safeguard:** Preserves strict per-user boundaries and transparent cost accounting.\n- **Recommendation:** Click **Cross-Evaluate Responses** below to preview blinded peer review.`;

  const inTokens = Math.max(48, Math.round(cleanPrompt.length / 4));
  const outTokensOpenAi = Math.max(42, Math.round(openaiResp.length / 4));
  const outTokensGemini = Math.max(38, Math.round(geminiResp.length / 4));

  const openaiRun: EvaluationModelRun = {
    provider: 'openai',
    model: params.openaiModel,
    status: 'success',
    responseText: openaiResp,
    errorMessage: '',
    executedAtIso: nowIso,
    latencyMs: 840,
    inputTokens: inTokens,
    outputTokens: outTokensOpenAi,
    totalTokens: inTokens + outTokensOpenAi,
    tokenCount: inTokens + outTokensOpenAi,
    tokenSource: 'reported',
    estimatedCostUsd: 0.000072,
    estimatedCostInr: 0.006156,
    costAvailable: true,
    wordCount: openaiResp.split(/\s+/).filter(Boolean).length,
  };

  const geminiRun: EvaluationModelRun = {
    provider: 'gemini',
    model: params.geminiModel,
    status: 'success',
    responseText: geminiResp,
    errorMessage: '',
    executedAtIso: nowIso,
    latencyMs: 620,
    inputTokens: inTokens,
    outputTokens: outTokensGemini,
    totalTokens: inTokens + outTokensGemini,
    tokenCount: inTokens + outTokensGemini,
    tokenSource: 'reported',
    estimatedCostUsd: 0.000059,
    estimatedCostInr: 0.0050445,
    costAvailable: true,
    wordCount: geminiResp.split(/\s+/).filter(Boolean).length,
  };

  return {
    id: `demo_eval_${Date.now()}`,
    ownerId: DEMO_UID,
    title,
    promptText: cleanPrompt,
    openaiRun,
    geminiRun,
    crossEvaluation: null,
    summary: buildDemoPerformanceSummary(openaiRun, geminiRun, null),
    executedAtIso: nowIso,
    createdAtIso: nowIso,
    updatedAtIso: nowIso,
  };
}

export function generateDemoCrossEvaluation(evaluation: EvaluationResult): EvaluationResult {
  if (evaluation.crossEvaluation) {
    return evaluation;
  }

  const nowIso = new Date().toISOString();
  const hasRealTimeRef = /\b(today|current|latest|2026|price|weather|stock|news)\b/i.test(
    evaluation.promptText
  );

  const reviewOfOpenAi = buildDemoCrossReview({
    reviewerProvider: 'gemini',
    reviewerModel: evaluation.geminiRun.model,
    targetProvider: 'openai',
    targetModel: evaluation.openaiRun.model,
    criteria: [
      {
        key: 'correctness',
        label: 'Correctness',
        status: hasRealTimeRef ? 'unverifiable' : 'scored',
        score: hasRealTimeRef ? null : 8.7,
        note: hasRealTimeRef
          ? 'External real-time claims cannot be verified from the prompt and response alone.'
          : 'Sound reasoning with no internal contradictions.',
      },
      { key: 'relevance', label: 'Relevance', status: 'scored', score: 9.0, note: 'Stays tightly aligned with the prompt.' },
      { key: 'clarity', label: 'Clarity', status: 'scored', score: 8.8, note: 'Numbered structure makes trade-offs easy to scan.' },
      { key: 'completeness', label: 'Completeness', status: 'scored', score: 8.4, note: 'Covers core safeguards and next actions.' },
      { key: 'instruction_following', label: 'Instruction following', status: 'scored', score: 9.0, note: 'Follows prompt constraints cleanly.' },
    ],
    strengths: ['Clear numbered trade-offs and actionable framing.', 'Explicit mention of validation checks.'],
    weaknesses: ['Could include a concrete implementation snippet for complex cases.'],
    summary: 'Clear, structured candidate response with strong relevance and practical edge-case awareness.',
    latencyMs: 760,
    inputTokens: (evaluation.openaiRun.outputTokens ?? 60) + 190,
    outputTokens: 135,
    costUsd: 0.0001185,
    costInr: 0.01013175,
  });

  const reviewOfGemini = buildDemoCrossReview({
    reviewerProvider: 'openai',
    reviewerModel: evaluation.openaiRun.model,
    targetProvider: 'gemini',
    targetModel: evaluation.geminiRun.model,
    criteria: [
      {
        key: 'correctness',
        label: 'Correctness',
        status: hasRealTimeRef ? 'unverifiable' : 'scored',
        score: hasRealTimeRef ? null : 8.5,
        note: hasRealTimeRef
          ? 'Live factual accuracy marked unverifiable without external lookup.'
          : 'Accurate summary of key architecture principles.',
      },
      { key: 'relevance', label: 'Relevance', status: 'scored', score: 8.8, note: 'Addresses the prompt directly without filler.' },
      { key: 'clarity', label: 'Clarity', status: 'scored', score: 9.0, note: 'Crisp bullet formatting improves readability.' },
      { key: 'completeness', label: 'Completeness', status: 'scored', score: 8.1, note: 'Concise coverage; slightly briefer on fallback cases.' },
      { key: 'instruction_following', label: 'Instruction following', status: 'scored', score: 8.8, note: 'Meets the prompt expectations cleanly.' },
    ],
    strengths: ['High clarity and conciseness.', 'Well-structured bullet layout.'],
    weaknesses: ['Brief treatment of edge-case failure modes.'],
    summary: 'Concise and highly readable response that trades some depth for brevity.',
    latencyMs: 810,
    inputTokens: (evaluation.geminiRun.outputTokens ?? 55) + 190,
    outputTokens: 128,
    costUsd: 0.00011355,
    costInr: 0.00970853,
  });

  const crossEvaluation: CrossEvaluationBundle = {
    executedAtIso: nowIso,
    reviewOfOpenAi,
    reviewOfGemini,
  };

  return {
    ...evaluation,
    crossEvaluation,
    summary: buildDemoPerformanceSummary(evaluation.openaiRun, evaluation.geminiRun, crossEvaluation),
    updatedAtIso: nowIso,
  };
}

const DEMO_FX_SNAPSHOT = {
  base: 'USD' as const,
  quote: 'INR' as const,
  rate: 85.5,
  effectiveDate: '2026-12-08',
  fetchedAtIso: '2026-12-08T01:00:00.000Z',
  source: 'reference_fallback' as const,
};

const DEMO_PRICING_REGISTRY: ModelPricingEntry[] = [
  {
    modelId: 'gemini-4-hydrogen',
    provider: 'gemini',
    kind: 'text',
    inputUsdPer1M: 0.15,
    cachedInputUsdPer1M: 0.0375,
    cacheWriteUsdPer1M: null,
    outputUsdPer1M: 0.6,
    embeddingUsdPer1M: null,
    usdPerCredit: null,
    effectiveDate: '2026-01-15',
    pricingSource: 'https://ai.google.dev/gemini-api/docs/pricing',
  },
  {
    modelId: 'gpt-4o-mini',
    provider: 'openai',
    kind: 'text',
    inputUsdPer1M: 0.15,
    cachedInputUsdPer1M: 0.075,
    cacheWriteUsdPer1M: null,
    outputUsdPer1M: 0.6,
    embeddingUsdPer1M: null,
    usdPerCredit: null,
    effectiveDate: '2024-07-18',
    pricingSource: 'https://openai.com/api/pricing/',
  },
  {
    modelId: 'claude-sonnet-4-20250514',
    provider: 'anthropic',
    kind: 'text',
    inputUsdPer1M: 3.0,
    cachedInputUsdPer1M: 0.3,
    cacheWriteUsdPer1M: 3.75,
    outputUsdPer1M: 15.0,
    embeddingUsdPer1M: null,
    usdPerCredit: null,
    effectiveDate: '2025-05-22',
    pricingSource: 'https://docs.anthropic.com/en/docs/about-claude/pricing',
  },
  {
    modelId: 'text-embedding-3-small',
    provider: 'openai',
    kind: 'embedding',
    inputUsdPer1M: 0.02,
    cachedInputUsdPer1M: null,
    cacheWriteUsdPer1M: null,
    outputUsdPer1M: null,
    embeddingUsdPer1M: 0.02,
    usdPerCredit: null,
    effectiveDate: '2024-01-25',
    pricingSource: 'https://openai.com/api/pricing/',
  },
  {
    modelId: 'tavily-search',
    provider: 'tavily',
    kind: 'search',
    inputUsdPer1M: null,
    cachedInputUsdPer1M: null,
    cacheWriteUsdPer1M: null,
    outputUsdPer1M: null,
    embeddingUsdPer1M: null,
    usdPerCredit: 0.008,
    effectiveDate: '2025-01-01',
    pricingSource: 'https://docs.tavily.com/documentation/api-credits',
  },
];

function demoRoundUsd(v: number): number {
  return Number(v.toFixed(10));
}

function demoRoundInr(v: number): number {
  return Number(v.toFixed(8));
}

export function buildDemoUsageDashboard(range: UsageDashboardRange): UsageDashboardSummary {
  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;

  const isoDaysAgo = (days: number, hourOffset = 0) =>
    new Date(now - days * dayMs - hourOffset * 3_600_000).toISOString();

  const rawExecutions: Array<{
    executionId: string;
    feature: UsageFeature;
    title: string;
    executedAtIso: string;
    durationMs: number;
    executionStatus: 'success' | 'partial' | 'error';
    invocations: ProviderInvocationRecord[];
  }> = [
    {
      executionId: 'demo_exec_chat_1',
      feature: 'chat',
      title: 'Web Research & Architecture Synthesis (Demo)',
      executedAtIso: isoDaysAgo(0, 1),
      durationMs: 2480,
      executionStatus: 'success',
      invocations: [
        {
          invocationId: 'demo_inv_chat_1_web',
          executionId: 'demo_exec_chat_1',
          uid: DEMO_UID,
          feature: 'chat',
          operation: 'web_research',
          provider: 'tavily',
          model: 'tavily-search',
          timestamp: isoDaysAgo(0, 1),
          durationMs: 620,
          uncachedInputTokens: null,
          cachedInputTokens: 0,
          cacheWriteTokens: 0,
          inputTokens: null,
          outputTokens: null,
          reasoningTokens: 0,
          totalTokens: null,
          searchCredits: 1,
          estimatedCostUsd: 0.008,
          estimatedCostInr: 0.684,
          pricingSnapshot: DEMO_PRICING_REGISTRY[4],
          exchangeRateSnapshot: DEMO_FX_SNAPSHOT,
          executionStatus: 'success',
          costStatus: 'known',
        },
        {
          invocationId: 'demo_inv_chat_1_llm',
          executionId: 'demo_exec_chat_1',
          uid: DEMO_UID,
          feature: 'chat',
          operation: 'chat_completion',
          provider: 'gemini',
          model: 'gemini-4-hydrogen',
          timestamp: isoDaysAgo(0, 1),
          durationMs: 1860,
          uncachedInputTokens: 2150,
          cachedInputTokens: 800,
          cacheWriteTokens: 0,
          inputTokens: 2950,
          outputTokens: 680,
          reasoningTokens: 120,
          totalTokens: 3630,
          searchCredits: null,
          estimatedCostUsd: 0.0007605,
          estimatedCostInr: 0.06502275,
          pricingSnapshot: DEMO_PRICING_REGISTRY[0],
          exchangeRateSnapshot: DEMO_FX_SNAPSHOT,
          executionStatus: 'success',
          costStatus: 'known',
        },
      ],
    },
    {
      executionId: 'demo_exec_brief_1',
      feature: 'daily_brief',
      title: 'Daily Brief 24h Inbox Analysis (Demo)',
      executedAtIso: isoDaysAgo(0, 4),
      durationMs: 2890,
      executionStatus: 'success',
      invocations: [
        {
          invocationId: 'demo_inv_brief_1',
          executionId: 'demo_exec_brief_1',
          uid: DEMO_UID,
          feature: 'daily_brief',
          operation: 'email_analysis',
          provider: 'gemini',
          model: 'gemini-4-hydrogen',
          timestamp: isoDaysAgo(0, 4),
          durationMs: 2890,
          uncachedInputTokens: 4820,
          cachedInputTokens: 0,
          cacheWriteTokens: 0,
          inputTokens: 4820,
          outputTokens: 910,
          reasoningTokens: 0,
          totalTokens: 5730,
          searchCredits: null,
          estimatedCostUsd: 0.001269,
          estimatedCostInr: 0.1084995,
          pricingSnapshot: DEMO_PRICING_REGISTRY[0],
          exchangeRateSnapshot: DEMO_FX_SNAPSHOT,
          executionStatus: 'success',
          costStatus: 'known',
        },
      ],
    },
    {
      executionId: 'demo_exec_eval_1',
      feature: 'evaluation',
      title: 'Eval: Webhook Idempotency Strategy (Demo)',
      executedAtIso: isoDaysAgo(1, 2),
      durationMs: 1650,
      executionStatus: 'success',
      invocations: [
        {
          invocationId: 'demo_inv_eval_1a',
          executionId: 'demo_exec_eval_1',
          uid: DEMO_UID,
          feature: 'evaluation',
          operation: 'eval_comparison',
          provider: 'gemini',
          model: 'gemini-4-hydrogen',
          timestamp: isoDaysAgo(1, 2),
          durationMs: 690,
          uncachedInputTokens: 118,
          cachedInputTokens: 0,
          cacheWriteTokens: 0,
          inputTokens: 118,
          outputTokens: 116,
          reasoningTokens: 0,
          totalTokens: 234,
          searchCredits: null,
          estimatedCostUsd: 0.0000873,
          estimatedCostInr: 0.00746415,
          pricingSnapshot: DEMO_PRICING_REGISTRY[0],
          exchangeRateSnapshot: DEMO_FX_SNAPSHOT,
          executionStatus: 'success',
          costStatus: 'known',
        },
        {
          invocationId: 'demo_inv_eval_1b',
          executionId: 'demo_exec_eval_1',
          uid: DEMO_UID,
          feature: 'evaluation',
          operation: 'eval_comparison',
          provider: 'openai',
          model: 'gpt-4o-mini',
          timestamp: isoDaysAgo(1, 2),
          durationMs: 910,
          uncachedInputTokens: 118,
          cachedInputTokens: 0,
          cacheWriteTokens: 0,
          inputTokens: 118,
          outputTokens: 142,
          reasoningTokens: 0,
          totalTokens: 260,
          searchCredits: null,
          estimatedCostUsd: 0.0001029,
          estimatedCostInr: 0.00879795,
          pricingSnapshot: DEMO_PRICING_REGISTRY[1],
          exchangeRateSnapshot: DEMO_FX_SNAPSHOT,
          executionStatus: 'success',
          costStatus: 'known',
        },
        {
          invocationId: 'demo_inv_eval_1c',
          executionId: 'demo_exec_eval_1',
          uid: DEMO_UID,
          feature: 'evaluation',
          operation: 'eval_cross_review',
          provider: 'gemini',
          model: 'gemini-4-hydrogen',
          timestamp: isoDaysAgo(1, 2),
          durationMs: 780,
          uncachedInputTokens: 295,
          cachedInputTokens: 0,
          cacheWriteTokens: 0,
          inputTokens: 295,
          outputTokens: 155,
          reasoningTokens: 0,
          totalTokens: 450,
          searchCredits: null,
          estimatedCostUsd: 0.00013725,
          estimatedCostInr: 0.01173488,
          pricingSnapshot: DEMO_PRICING_REGISTRY[0],
          exchangeRateSnapshot: DEMO_FX_SNAPSHOT,
          executionStatus: 'success',
          costStatus: 'known',
        },
        {
          invocationId: 'demo_inv_eval_1d',
          executionId: 'demo_exec_eval_1',
          uid: DEMO_UID,
          feature: 'evaluation',
          operation: 'eval_cross_review',
          provider: 'openai',
          model: 'gpt-4o-mini',
          timestamp: isoDaysAgo(1, 2),
          durationMs: 840,
          uncachedInputTokens: 282,
          cachedInputTokens: 0,
          cacheWriteTokens: 0,
          inputTokens: 282,
          outputTokens: 148,
          reasoningTokens: 0,
          totalTokens: 430,
          searchCredits: null,
          estimatedCostUsd: 0.0001311,
          estimatedCostInr: 0.01120905,
          pricingSnapshot: DEMO_PRICING_REGISTRY[1],
          exchangeRateSnapshot: DEMO_FX_SNAPSHOT,
          executionStatus: 'success',
          costStatus: 'known',
        },
      ],
    },
    {
      executionId: 'demo_exec_kb_1',
      feature: 'knowledge_base',
      title: 'Knowledge Base Index: Q3_AI_Strategy_Memo.pdf (Demo)',
      executedAtIso: isoDaysAgo(3, 3),
      durationMs: 940,
      executionStatus: 'success',
      invocations: [
        {
          invocationId: 'demo_inv_kb_1',
          executionId: 'demo_exec_kb_1',
          uid: DEMO_UID,
          feature: 'knowledge_base',
          operation: 'document_embedding',
          provider: 'openai',
          model: 'text-embedding-3-small',
          timestamp: isoDaysAgo(3, 3),
          durationMs: 940,
          uncachedInputTokens: 12400,
          cachedInputTokens: 0,
          cacheWriteTokens: 0,
          inputTokens: 12400,
          outputTokens: 0,
          reasoningTokens: 0,
          totalTokens: 12400,
          searchCredits: null,
          estimatedCostUsd: 0.000248,
          estimatedCostInr: 0.021204,
          pricingSnapshot: DEMO_PRICING_REGISTRY[3],
          exchangeRateSnapshot: DEMO_FX_SNAPSHOT,
          executionStatus: 'success',
          costStatus: 'known',
        },
      ],
    },
    {
      executionId: 'demo_exec_kb_unknown',
      feature: 'knowledge_base',
      title: 'Knowledge Base Index: Vendor_SLA_Checklist.docx (Unknown Cost Demo)',
      executedAtIso: isoDaysAgo(9, 1),
      durationMs: 780,
      executionStatus: 'success',
      invocations: [
        {
          invocationId: 'demo_inv_kb_unknown',
          executionId: 'demo_exec_kb_unknown',
          uid: DEMO_UID,
          feature: 'knowledge_base',
          operation: 'document_embedding',
          provider: 'gemini',
          model: 'gemini-embedding-2',
          timestamp: isoDaysAgo(9, 1),
          durationMs: 780,
          uncachedInputTokens: null,
          cachedInputTokens: 0,
          cacheWriteTokens: 0,
          inputTokens: null,
          outputTokens: null,
          reasoningTokens: 0,
          totalTokens: null,
          searchCredits: null,
          estimatedCostUsd: null,
          estimatedCostInr: null,
          pricingSnapshot: null,
          exchangeRateSnapshot: DEMO_FX_SNAPSHOT,
          executionStatus: 'success',
          costStatus: 'unavailable',
          unavailableReason: 'Embedding provider did not return token usage metadata.',
        },
      ],
    },
  ];

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const startOfMonth = new Date(startOfToday.getFullYear(), startOfToday.getMonth(), 1);
  const minMs =
    range === 'today'
      ? startOfToday.getTime()
      : range === '7d'
        ? startOfToday.getTime() - 6 * dayMs
        : range === '30d'
          ? startOfToday.getTime() - 29 * dayMs
          : range === 'month'
            ? startOfMonth.getTime()
            : null;

  const inRange = rawExecutions.filter((ex) => {
    if (minMs === null) return true;
    return Date.parse(ex.executedAtIso) >= minMs;
  });

  const featureLabels: Record<UsageFeature, string> = {
    chat: 'AI Chat',
    daily_brief: 'Daily Brief',
    evaluation: 'AI Evaluation Lab',
    knowledge_base: 'Knowledge Base',
  };
  const providerLabels: Record<UsageProviderId, string> = {
    gemini: 'Google Gemini',
    openai: 'OpenAI',
    anthropic: 'Anthropic Claude',
    tavily: 'Tavily Web Search',
  };
  const operationLabels: Record<UsageOperation, string> = {
    chat_completion: 'Chat Completion',
    history_summarization: 'History Summarization',
    email_analysis: 'Email Analysis',
    web_research: 'Web Research',
    eval_comparison: 'Model Comparison',
    eval_cross_review: 'Cross-Model Peer Review',
    document_embedding: 'Document Embedding',
    scanned_pdf_ocr: 'Scanned PDF OCR',
  };

  const featureMap = new Map<string, ReconciledSpendBucket>();
  (['chat', 'daily_brief', 'evaluation', 'knowledge_base'] as const).forEach((f) => {
    featureMap.set(f, {
      key: f,
      label: featureLabels[f],
      requestsCount: 0,
      invocationsCount: 0,
      knownCostInvocationsCount: 0,
      unknownCostInvocationsCount: 0,
      reportedTokens: 0,
      searchCredits: 0,
      estimatedCostUsd: 0,
      estimatedCostInr: 0,
    });
  });

  const providerMap = new Map<string, ReconciledSpendBucket>();
  const operationMap = new Map<string, ReconciledSpendBucket>();
  const dailyMap = new Map<string, {
    date: string;
    label: string;
    requestsCount: number;
    invocationsCount: number;
    unknownCostInvocationsCount: number;
    reportedTokens: number;
    estimatedCostUsd: number;
    estimatedCostInr: number;
  }>();

  let totalEstimatedCostInr = 0;
  let totalEstimatedCostUsd = 0;
  let knownCostRequestsCount = 0;
  let unknownCostRequestsCount = 0;
  let knownCostInvocationsCount = 0;
  let unknownCostInvocationsCount = 0;
  let knownExecInr = 0;
  let knownExecUsd = 0;
  let totalReportedTokens = 0;
  let totalInputTokens = 0;
  let totalOutputTokens = 0;
  let totalCachedInputTokens = 0;
  let totalReasoningTokens = 0;
  let totalSearchCredits = 0;

  const recentExecutions: ExecutionHistoryItem[] = [];

  for (const ex of inRange) {
    let exInr = 0;
    let exUsd = 0;
    let exKnown = 0;
    let exUnknown = 0;
    let exInput: number | null = null;
    let exOutput: number | null = null;
    let exTotal: number | null = null;
    let exCached = 0;
    let exReasoning = 0;
    let exCredits = 0;
    const seenProv = new Set<string>();
    const seenOp = new Set<string>();
    const dateKey = ex.executedAtIso.slice(0, 10);

    if (!dailyMap.has(dateKey)) {
      dailyMap.set(dateKey, {
        date: dateKey,
        label: new Date(ex.executedAtIso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
        requestsCount: 0,
        invocationsCount: 0,
        unknownCostInvocationsCount: 0,
        reportedTokens: 0,
        estimatedCostUsd: 0,
        estimatedCostInr: 0,
      });
    }
    const dayPoint = dailyMap.get(dateKey)!;
    dayPoint.requestsCount += 1;

    const fb = featureMap.get(ex.feature)!;
    fb.requestsCount += 1;

    for (const inv of ex.invocations) {
      if (typeof inv.inputTokens === 'number') {
        exInput = (exInput ?? 0) + inv.inputTokens;
        totalInputTokens += inv.inputTokens;
      }
      if (typeof inv.outputTokens === 'number') {
        exOutput = (exOutput ?? 0) + inv.outputTokens;
        totalOutputTokens += inv.outputTokens;
      }
      if (typeof inv.totalTokens === 'number') {
        exTotal = (exTotal ?? 0) + inv.totalTokens;
        totalReportedTokens += inv.totalTokens;
      }
      exCached += inv.cachedInputTokens;
      exReasoning += inv.reasoningTokens;
      exCredits += inv.searchCredits ?? 0;
      totalCachedInputTokens += inv.cachedInputTokens;
      totalReasoningTokens += inv.reasoningTokens;
      totalSearchCredits += inv.searchCredits ?? 0;

      if (!providerMap.has(inv.provider)) {
        providerMap.set(inv.provider, {
          key: inv.provider,
          label: providerLabels[inv.provider],
          requestsCount: 0,
          invocationsCount: 0,
          knownCostInvocationsCount: 0,
          unknownCostInvocationsCount: 0,
          reportedTokens: 0,
          searchCredits: 0,
          estimatedCostUsd: 0,
          estimatedCostInr: 0,
        });
      }
      const pb = providerMap.get(inv.provider)!;
      if (!seenProv.has(inv.provider)) {
        pb.requestsCount += 1;
        seenProv.add(inv.provider);
      }

      if (!operationMap.has(inv.operation)) {
        operationMap.set(inv.operation, {
          key: inv.operation,
          label: operationLabels[inv.operation],
          requestsCount: 0,
          invocationsCount: 0,
          knownCostInvocationsCount: 0,
          unknownCostInvocationsCount: 0,
          reportedTokens: 0,
          searchCredits: 0,
          estimatedCostUsd: 0,
          estimatedCostInr: 0,
        });
      }
      const ob = operationMap.get(inv.operation)!;
      if (!seenOp.has(inv.operation)) {
        ob.requestsCount += 1;
        seenOp.add(inv.operation);
      }

      [fb, pb, ob].forEach((b) => {
        b.invocationsCount += 1;
        b.reportedTokens += inv.totalTokens ?? 0;
        b.searchCredits += inv.searchCredits ?? 0;
      });
      dayPoint.invocationsCount += 1;
      dayPoint.reportedTokens += inv.totalTokens ?? 0;

      if (inv.costStatus === 'known' && typeof inv.estimatedCostInr === 'number' && typeof inv.estimatedCostUsd === 'number') {
        exKnown += 1;
        exInr += inv.estimatedCostInr;
        exUsd += inv.estimatedCostUsd;
        knownCostInvocationsCount += 1;
        totalEstimatedCostInr = demoRoundInr(totalEstimatedCostInr + inv.estimatedCostInr);
        totalEstimatedCostUsd = demoRoundUsd(totalEstimatedCostUsd + inv.estimatedCostUsd);
        [fb, pb, ob].forEach((b) => {
          b.knownCostInvocationsCount += 1;
          b.estimatedCostInr = demoRoundInr(b.estimatedCostInr + inv.estimatedCostInr!);
          b.estimatedCostUsd = demoRoundUsd(b.estimatedCostUsd + inv.estimatedCostUsd!);
        });
        dayPoint.estimatedCostInr = demoRoundInr(dayPoint.estimatedCostInr + inv.estimatedCostInr);
        dayPoint.estimatedCostUsd = demoRoundUsd(dayPoint.estimatedCostUsd + inv.estimatedCostUsd);
      } else {
        exUnknown += 1;
        unknownCostInvocationsCount += 1;
        [fb, pb, ob].forEach((b) => {
          b.unknownCostInvocationsCount += 1;
        });
        dayPoint.unknownCostInvocationsCount += 1;
      }
    }

    const exCostStatus =
      exKnown > 0 && exUnknown === 0 ? 'known' : exKnown > 0 ? 'partial' : 'unavailable';
    if (exCostStatus === 'known') {
      knownCostRequestsCount += 1;
      knownExecInr += exInr;
      knownExecUsd += exUsd;
    } else {
      unknownCostRequestsCount += 1;
    }

    recentExecutions.push({
      executionId: ex.executionId,
      uid: DEMO_UID,
      feature: ex.feature,
      title: ex.title,
      executedAtIso: ex.executedAtIso,
      durationMs: ex.durationMs,
      executionStatus: ex.executionStatus,
      invocationIds: ex.invocations.map((i) => i.invocationId),
      invocationCount: ex.invocations.length,
      reportedInputTokens: exInput,
      reportedOutputTokens: exOutput,
      reportedTotalTokens: exTotal,
      cachedInputTokens: exCached,
      cacheWriteTokens: 0,
      reasoningTokens: exReasoning,
      searchCredits: exCredits,
      estimatedCostUsd: exKnown > 0 ? demoRoundUsd(exUsd) : null,
      estimatedCostInr: exKnown > 0 ? demoRoundInr(exInr) : null,
      costStatus: exCostStatus,
      unknownCostInvocationsCount: exUnknown,
      providers: Array.from(new Set(ex.invocations.map((i) => i.provider))),
      models: Array.from(new Set(ex.invocations.map((i) => i.model))),
      operations: Array.from(new Set(ex.invocations.map((i) => i.operation))),
      invocations: ex.invocations,
    });
  }

  return {
    range,
    disclaimer:
      'Explore Demo Mode synthetic usage ledger. Monetary values illustrate estimated API costs calculated from provider-reported usage metadata and stored pricing/FX snapshots — not official provider invoices.',
    currency: 'INR',
    totalEstimatedCostInr,
    totalEstimatedCostUsd,
    totalRequests: inRange.length,
    totalInvocations: knownCostInvocationsCount + unknownCostInvocationsCount,
    knownCostRequestsCount,
    unknownCostRequestsCount,
    knownCostInvocationsCount,
    unknownCostInvocationsCount,
    averageKnownCostPerRequestInr:
      knownCostRequestsCount > 0 ? demoRoundInr(knownExecInr / knownCostRequestsCount) : null,
    averageKnownCostPerRequestUsd:
      knownCostRequestsCount > 0 ? demoRoundUsd(knownExecUsd / knownCostRequestsCount) : null,
    totalReportedTokens,
    totalInputTokens,
    totalOutputTokens,
    totalCachedInputTokens,
    totalReasoningTokens,
    totalSearchCredits,
    dailySeries: Array.from(dailyMap.values()).sort((a, b) => a.date.localeCompare(b.date)),
    byFeature: Array.from(featureMap.values()),
    byProvider: Array.from(providerMap.values()).sort((a, b) => b.estimatedCostInr - a.estimatedCostInr),
    byOperation: Array.from(operationMap.values()).sort((a, b) => b.estimatedCostInr - a.estimatedCostInr),
    recentExecutions,
    activeExchangeRate: DEMO_FX_SNAPSHOT,
    pricingRegistry: DEMO_PRICING_REGISTRY,
  };
}
