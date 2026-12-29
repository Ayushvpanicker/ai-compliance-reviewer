import type {
  QueueStats,
  ReviewQueueItem,
  ReviewRecord,
} from "./schemas";

const REVIEW_RECORDS: ReviewRecord[] = [
  {
    id: "rev-eu-ai-act-001",
    documentId: "doc-talentrank-eu-2026",
    documentTitle: "EU AI Act High-Risk Assessment — TalentRank v3.2",
    documentType: "Conformity Assessment",
    framework: "EU AI Act",
    status: "completed",
    decision: "needs_revision",
    riskScore: 74,
    findingCount: 5,
    criticalCount: 1,
    chunkCount: 7,
    submittedBy: "Nadia Kowalski, VP People Systems (Northbridge Group)",
    submittedAt: "2026-12-18T08:45:00Z",
    updatedAt: "2026-12-18T11:20:00Z",
    chunks: [
      {
        id: "chk-eu-01",
        index: 0,
        sectionTitle: "1. Intended Purpose & Risk Classification",
        pageNumber: 1,
        tokenCount: 112,
        hash: "sha256:9f2c8b4e1a",
        metadata: { clause: "Article 6(2)", annex: "Annex III §4(a)" },
        content:
          "TalentRank v3.2 scores and ranks incoming job applicants for software engineering, operations, and finance requisitions across EU and UK legal entities. Because the system evaluates natural persons to filter candidates prior to recruiter screening, it falls within Annex III, Section 4(a) of Regulation (EU) 2024/1689 as a high-risk AI system subject to mandatory conformity assessment prior to deployment.",
      },
      {
        id: "chk-eu-02",
        index: 1,
        sectionTitle: "2. Training Data Provenance & Governance",
        pageNumber: 2,
        tokenCount: 124,
        hash: "sha256:3d7a10c5f8",
        metadata: { clause: "Article 10", datasetVersion: "hr-2021-2025-q3" },
        content:
          "Model weights are fine-tuned on historical hiring decisions collected between January 2021 and September 2025 from four regional applicant tracking databases. Records exported from legacy subsidiary databases lacked standardized demographic parity tags, and the engineering team relied on proxy-free feature filtering rather than running an independent bias audit across protected age and gender cohorts prior to training freeze.",
      },
      {
        id: "chk-eu-03",
        index: 2,
        sectionTitle: "3. Human Oversight & Recruiter Override Protocol",
        pageNumber: 3,
        tokenCount: 118,
        hash: "sha256:7b4e91a2d6",
        metadata: { clause: "Article 14", workflow: "ATS auto-advance" },
        content:
          "Recruiters view a percentile compatibility score alongside a three-bullet competency summary inside the applicant tracking workbench. Applicants scoring below the 35th percentile are automatically routed to a batch rejection queue that sends templated notices after 48 hours unless a hiring manager manually opens the archive folder and restores the record.",
      },
      {
        id: "chk-eu-04",
        index: 3,
        sectionTitle: "4. Candidate Transparency & Notification",
        pageNumber: 4,
        tokenCount: 105,
        hash: "sha256:5c8e22f0a1",
        metadata: { clause: "Article 26(7) / GDPR Art. 13" },
        content:
          "The careers portal privacy notice states that Northbridge uses modern software tools and analytics to streamline application review. It does not explicitly notify applicants that an automated scoring system ranks their profile, nor does it describe the main criteria weighted by the model or provide a direct link to request human reconsideration.",
      },
      {
        id: "chk-eu-05",
        index: 4,
        sectionTitle: "5. Logging, Traceability & Retention",
        pageNumber: 5,
        tokenCount: 98,
        hash: "sha256:1a9f44d7e3",
        metadata: { clause: "Article 12 & Article 19", storage: "eu-central-1" },
        content:
          "Inference requests, model version identifiers, feature contribution vectors, and recruiter override actions are emitted as structured JSON events to an immutable object store hosted in Frankfurt (eu-central-1). Logs are retained for a rolling window of 90 days before automated lifecycle expiration permanently deletes raw inference payloads.",
      },
      {
        id: "chk-eu-06",
        index: 5,
        sectionTitle: "6. Accuracy, Robustness & Drift Monitoring",
        pageNumber: 6,
        tokenCount: 101,
        hash: "sha256:8e3b77c2f9",
        metadata: { clause: "Article 15" },
        content:
          "Quarterly calibration reports track precision-at-20 against recruiter interview shortlists. Adversarial perturbation checks covering resume keyword stuffing and invisible text injection were executed in staging, reducing top-decile manipulation rates from 14.2% to 2.1%. Threshold recalibration requires sign-off from the People Analytics Lead.",
      },
      {
        id: "chk-eu-07",
        index: 6,
        sectionTitle: "7. Post-Market Monitoring & Incident Escalation",
        pageNumber: 7,
        tokenCount: 96,
        hash: "sha256:6d0c55b8a4",
        metadata: { clause: "Article 72 & Article 73" },
        content:
          "A standing governance committee meets semi-annually to review complaints, appeal outcomes, and selection-rate differentials. However, the incident runbook defines serious incident reporting solely for personal data breaches under GDPR Article 33 and omits the EU AI Act Article 73 notification timeline to national market surveillance authorities.",
      },
    ],
    verdict: {
      reviewId: "rev-eu-ai-act-001",
      documentId: "doc-talentrank-eu-2026",
      documentTitle: "EU AI Act High-Risk Assessment — TalentRank v3.2",
      decision: "needs_revision",
      riskScore: 74,
      summary:
        "TalentRank v3.2 is correctly classified as a high-risk AI system under Annex III §4(a), but exhibits one critical gap in human oversight (automated low-score rejections without active human review) and high-severity gaps in Article 10 bias testing, Article 12 log retention duration, and Article 26(7) applicant transparency. Remediation is required prior to EU production launch.",
      frameworksChecked: ["EU AI Act", "GDPR", "ISO 27001"],
      modelId: "compliance-auditor-v2.4",
      groundednessScore: 0.94,
      reviewedAt: "2026-12-18T11:20:00Z",
      reviewerNotes:
        "Coordinate with Frankfurt Legal Counsel to verify Article 12 minimum six-month retention floor and disable auto-rejection queue immediately.",
      findings: [
        {
          id: "fnd-eu-001",
          ruleCode: "EU-AIA-ART14-01",
          framework: "EU AI Act",
          severity: "critical",
          status: "open",
          title: "Automated Rejection Queue Bypasses Active Human Oversight",
          description:
            "Routing applicants below the 35th percentile straight to a 48-hour batch rejection workflow creates a de facto automated decision with legal or similarly significant effects, failing Article 14 effective human oversight and GDPR Article 22 safeguards.",
          recommendation:
            "Disable automatic rejection triggers and require explicit recruiter review and sign-off before any rejection notification is dispatched. Document override latency and reversal rates.",
          confidence: 0.97,
          citedChunkIds: ["chk-eu-03"],
          excerpt:
            "Applicants scoring below the 35th percentile are automatically routed to a batch rejection queue that sends templated notices after 48 hours unless a hiring manager manually opens the archive folder and restores the record.",
          createdAt: "2026-12-18T11:18:10Z",
          updatedAt: "2026-12-18T11:20:00Z",
        },
        {
          id: "fnd-eu-002",
          ruleCode: "EU-AIA-ART10-03",
          framework: "EU AI Act",
          severity: "high",
          status: "open",
          title: "Missing Pre-Deployment Bias & Cohort Parity Evaluation",
          description:
            "Historical training data from legacy subsidiaries lacked demographic parity tags, and engineering bypassed cohort-level bias testing prior to freezing the model weights. Proxy-free filtering alone does not prevent disparate impact.",
          recommendation:
            "Commission an independent pre-deployment bias assessment using privacy-preserving evaluation cohorts and document residual risk mitigations in the technical documentation annex.",
          confidence: 0.93,
          citedChunkIds: ["chk-eu-02"],
          excerpt:
            "Records exported from legacy subsidiary databases lacked standardized demographic parity tags, and the engineering team relied on proxy-free feature filtering rather than running an independent bias audit across protected age and gender cohorts prior to training freeze.",
          createdAt: "2026-12-18T11:18:22Z",
          updatedAt: "2026-12-18T11:20:00Z",
        },
        {
          id: "fnd-eu-003",
          ruleCode: "EU-AIA-ART19-02",
          framework: "EU AI Act",
          severity: "high",
          status: "open",
          title: "90-Day Log Retention Falls Short of Statutory Minimum",
          description:
            "Article 19 requires automatically generated logs for high-risk AI systems to be kept for at least six months (unless stricter national or sectoral law applies). Current lifecycle rules delete raw inference payloads after 90 days.",
          recommendation:
            "Extend immutable log retention in eu-central-1 to a minimum of 180 days (or align with local employment litigation hold rules) and add retention policy enforcement checks to CI/CD.",
          confidence: 0.95,
          citedChunkIds: ["chk-eu-05"],
          excerpt:
            "Logs are retained for a rolling window of 90 days before automated lifecycle expiration permanently deletes raw inference payloads.",
          createdAt: "2026-12-18T11:18:35Z",
          updatedAt: "2026-12-18T11:20:00Z",
        },
        {
          id: "fnd-eu-004",
          ruleCode: "GDPR-ART13-04",
          framework: "GDPR",
          severity: "medium",
          status: "acknowledged",
          title: "Insufficient Applicant Disclosure of Automated Ranking",
          description:
            "Generic reference to 'modern software tools and analytics' does not satisfy Article 26(7) EU AI Act worker/applicant notification or GDPR Articles 13(2)(f) and 14 transparency obligations for automated evaluation.",
          recommendation:
            "Update the careers portal privacy notice to disclose automated scoring, main weighting factors, expected impact, and a one-click path to request human review without adverse consequence.",
          confidence: 0.91,
          citedChunkIds: ["chk-eu-04"],
          excerpt:
            "It does not explicitly notify applicants that an automated scoring system ranks their profile, nor does it describe the main criteria weighted by the model or provide a direct link to request human reconsideration.",
          createdAt: "2026-12-18T11:18:49Z",
          updatedAt: "2026-12-18T11:20:00Z",
        },
        {
          id: "fnd-eu-005",
          ruleCode: "EU-AIA-ART73-01",
          framework: "EU AI Act",
          severity: "low",
          status: "open",
          title: "Incident Runbook Omits AI Act Market Surveillance Notice",
          description:
            "The escalation procedure covers GDPR Article 33 personal data breaches but omits mandatory reporting to national market surveillance authorities under EU AI Act Article 73 for serious AI incidents.",
          recommendation:
            "Add an AI-specific serious incident classification matrix and 15-day (or 2-day/10-day where applicable) reporting workflow to the incident response playbook.",
          confidence: 0.88,
          citedChunkIds: ["chk-eu-07"],
          excerpt:
            "However, the incident runbook defines serious incident reporting solely for personal data breaches under GDPR Article 33 and omits the EU AI Act Article 73 notification timeline to national market surveillance authorities.",
          createdAt: "2026-12-18T11:19:02Z",
          updatedAt: "2026-12-18T11:20:00Z",
        },
      ],
    },
  },
  {
    id: "rev-soc2-dpa-002",
    documentId: "doc-helix-dpa-2026",
    documentTitle: "SOC 2 Type II Vendor DPA — Helix Inference Cloud",
    documentType: "Vendor DPA",
    framework: "SOC 2",
    status: "completed",
    decision: "approved_with_conditions",
    riskScore: 46,
    findingCount: 4,
    criticalCount: 0,
    chunkCount: 7,
    submittedBy: "David Okafor, Director of Vendor Risk (Meridian Bank)",
    submittedAt: "2026-12-16T14:10:00Z",
    updatedAt: "2026-12-17T09:35:00Z",
    chunks: [
      {
        id: "chk-soc-01",
        index: 0,
        sectionTitle: "1. Scope & Sub-Processor Authorization",
        pageNumber: 1,
        tokenCount: 108,
        hash: "sha256:4a1d9c6e2b",
        metadata: { clause: "DPA §2.1", soc2Criteria: "CC9.2" },
        content:
          "Helix Inference Cloud acts as a data processor for prompt and completion payloads routed through its managed GPU gateway. Section 2.1 grants general written authorization for infrastructure sub-processors listed on an external web page, with email notifications sent 10 calendar days before a new sub-processor begins processing customer content.",
      },
      {
        id: "chk-soc-02",
        index: 1,
        sectionTitle: "2. Model Training & Zero-Retention Commitment",
        pageNumber: 2,
        tokenCount: 114,
        hash: "sha256:2f8b53a7c1",
        metadata: { clause: "DPA §3.4", soc2Criteria: "C1.1" },
        content:
          "Enterprise API traffic is excluded from foundational model training and reinforcement learning datasets by default. Abuse-monitoring logs retain redacted metadata for 30 days inside an isolated security enclave, while raw prompt payloads may be temporarily cached up to 72 hours strictly for automated safety classifier appeals and latency recovery.",
      },
      {
        id: "chk-soc-03",
        index: 2,
        sectionTitle: "3. Encryption & Key Management Controls",
        pageNumber: 3,
        tokenCount: 99,
        hash: "sha256:9c4e11d8a0",
        metadata: { clause: "Schedule B §1", soc2Criteria: "CC6.1 / CC6.7" },
        content:
          "All external inference traffic is encrypted in transit using TLS 1.3 with perfect forward secrecy, and persistent storage volumes use AES-256-GCM encryption managed via hardware security modules. Customer-managed encryption keys (CMEK) are available only on the Dedicated Cluster tier and are omitted from this Standard Enterprise order form.",
      },
      {
        id: "chk-soc-04",
        index: 3,
        sectionTitle: "4. Security Incident Notification SLA",
        pageNumber: 4,
        tokenCount: 103,
        hash: "sha256:7e6a30f4b2",
        metadata: { clause: "DPA §6.2", soc2Criteria: "CC7.4" },
        content:
          "Helix commits to notifying Meridian Bank without undue delay and no later than 72 hours after confirming a personal data breach impacting customer payloads. Initial notices include affected account identifiers, estimated record scope, root-cause summary, and assigned incident commander contact details.",
      },
      {
        id: "chk-soc-05",
        index: 4,
        sectionTitle: "5. Audit Rights & SOC 2 Report Scope",
        pageNumber: 5,
        tokenCount: 110,
        hash: "sha256:5b2d88e9c7",
        metadata: { clause: "DPA §8.1", soc2Criteria: "CC2.2" },
        content:
          "Helix delivers an annual SOC 2 Type II report covering Security, Availability, and Confidentiality trust services criteria alongside an annual third-party penetration test executive summary. The latest examination window closed June 30, 2026, and no bridge letter is attached for the intervening six-month gap.",
      },
      {
        id: "chk-soc-06",
        index: 5,
        sectionTitle: "6. Access Control & Support Impersonation",
        pageNumber: 6,
        tokenCount: 95,
        hash: "sha256:1d7c46a3e5",
        metadata: { clause: "Schedule B §4", soc2Criteria: "CC6.2 / CC6.3" },
        content:
          "Production cluster access requires phishing-resistant FIDO2 hardware MFA, just-in-time privilege elevation capped at 4 hours, and mandatory ticket linkage approved by an on-call security lead. Session transcripts are streamed to a tamper-evident SIEM inspected daily for anomalous query patterns.",
      },
      {
        id: "chk-soc-07",
        index: 6,
        sectionTitle: "7. Termination & Data Deletion Certificate",
        pageNumber: 7,
        tokenCount: 92,
        hash: "sha256:8a3f92d1b6",
        metadata: { clause: "DPA §9.3", soc2Criteria: "C1.2" },
        content:
          "Within 30 days of contract termination, Helix deletes all active workspace data, fine-tuned adapter weights, and vector index snapshots. Backups rotate off encrypted archival storage within 90 days, and a signed Certificate of Destruction is provided upon written customer request.",
      },
    ],
    verdict: {
      reviewId: "rev-soc2-dpa-002",
      documentId: "doc-helix-dpa-2026",
      documentTitle: "SOC 2 Type II Vendor DPA — Helix Inference Cloud",
      decision: "approved_with_conditions",
      riskScore: 46,
      summary:
        "Core security controls—including TLS 1.3, AES-256-GCM storage, zero training retention, and FIDO2 just-in-time admin access—meet Meridian Bank baseline standards. Approval is conditional on obtaining a signed SOC 2 bridge letter covering July–December 2026, narrowing the 72-hour raw prompt cache exception, and tightening breach notice and sub-processor objection timelines.",
      frameworksChecked: ["SOC 2", "ISO 27001", "GDPR"],
      modelId: "compliance-auditor-v2.4",
      groundednessScore: 0.92,
      reviewedAt: "2026-12-17T09:35:00Z",
      reviewerNotes:
        "Conditional approval valid for 45 days pending receipt of signed SOC 2 bridge letter from Helix VP Security.",
      findings: [
        {
          id: "fnd-soc-001",
          ruleCode: "SOC2-CC2.2-01",
          framework: "SOC 2",
          severity: "high",
          status: "open",
          title: "Missing SOC 2 Type II Bridge Letter for Six-Month Gap",
          description:
            "The attached SOC 2 Type II report closed on June 30, 2026, leaving nearly six months without written management attestation that control effectiveness has not degraded materially.",
          recommendation:
            "Obtain a signed bridge letter covering July 1, 2026 through execution date before enabling production customer PII traffic.",
          confidence: 0.96,
          citedChunkIds: ["chk-soc-05"],
          excerpt:
            "The latest examination window closed June 30, 2026, and no bridge letter is attached for the intervening six-month gap.",
          createdAt: "2026-12-17T09:31:12Z",
          updatedAt: "2026-12-17T09:35:00Z",
        },
        {
          id: "fnd-soc-002",
          ruleCode: "SOC2-C1.1-02",
          framework: "SOC 2",
          severity: "medium",
          status: "open",
          title: "72-Hour Raw Prompt Cache Conflicts with Strict Zero-Retention",
          description:
            "Although payloads are excluded from training, permitting raw prompt caching for up to 72 hours introduces residual confidentiality exposure if bank customer identifiers are submitted.",
          recommendation:
            "Execute a zero-data-retention (ZDR) addendum disabling raw prompt caching for Meridian API keys, or enforce client-side PII redaction prior to egress.",
          confidence: 0.9,
          citedChunkIds: ["chk-soc-02"],
          excerpt:
            "raw prompt payloads may be temporarily cached up to 72 hours strictly for automated safety classifier appeals and latency recovery.",
          createdAt: "2026-12-17T09:32:04Z",
          updatedAt: "2026-12-17T09:35:00Z",
        },
        {
          id: "fnd-soc-003",
          ruleCode: "ISO27001-A.15.2-01",
          framework: "ISO 27001",
          severity: "medium",
          status: "acknowledged",
          title: "10-Day Sub-Processor Notice Period Too Short for Security Review",
          description:
            "A 10-calendar-day advance notice window provides insufficient time for Meridian Vendor Risk to assess new downstream GPU processors and exercise objection rights before data flows commence.",
          recommendation:
            "Amend Section 2.1 to require 30 calendar days advance notice and define a penalty-free termination right for unresolved security objections.",
          confidence: 0.89,
          citedChunkIds: ["chk-soc-01"],
          excerpt:
            "email notifications sent 10 calendar days before a new sub-processor begins processing customer content.",
          createdAt: "2026-12-17T09:33:18Z",
          updatedAt: "2026-12-17T09:35:00Z",
        },
        {
          id: "fnd-soc-004",
          ruleCode: "SOC2-CC7.4-03",
          framework: "SOC 2",
          severity: "low",
          status: "open",
          title: "72-Hour Vendor Notice Consumes Entire Regulatory Window",
          description:
            "When a controller must report qualifying breaches within 72 hours under GDPR Article 33 or financial sector rules, receiving vendor notice at hour 72 leaves zero margin for investigation and filing.",
          recommendation:
            "Shorten confirmed breach notification SLA in DPA §6.2 from 72 hours to 36 hours (with preliminary notice within 24 hours).",
          confidence: 0.92,
          citedChunkIds: ["chk-soc-04"],
          excerpt:
            "Helix commits to notifying Meridian Bank without undue delay and no later than 72 hours after confirming a personal data breach impacting customer payloads.",
          createdAt: "2026-12-17T09:34:05Z",
          updatedAt: "2026-12-17T09:35:00Z",
        },
      ],
    },
  },
  {
    id: "rev-gdpr-dpia-003",
    documentId: "doc-support-rag-dpia-2026",
    documentTitle: "GDPR Article 35 DPIA — Customer Support RAG Copilot",
    documentType: "DPIA",
    framework: "GDPR",
    status: "completed",
    decision: "needs_revision",
    riskScore: 68,
    findingCount: 5,
    criticalCount: 1,
    chunkCount: 7,
    submittedBy: "Claire Deschamps, Data Protection Officer (Kestrel Commerce)",
    submittedAt: "2026-12-15T10:05:00Z",
    updatedAt: "2026-12-15T16:40:00Z",
    chunks: [
      {
        id: "chk-gdp-01",
        index: 0,
        sectionTitle: "1. Processing Overview & Data Categories",
        pageNumber: 1,
        tokenCount: 110,
        hash: "sha256:6c2a9f4b1d",
        metadata: { clause: "GDPR Art. 35(7)(a)" },
        content:
          "The Customer Support RAG Copilot retrieves historical Zendesk tickets, order histories, refund correspondence, and internal troubleshooting articles to draft agent replies in real time. Historical tickets frequently contain unredacted full names, postal addresses, phone numbers, and free-text descriptions submitted by customers during billing or warranty disputes.",
      },
      {
        id: "chk-gdp-02",
        index: 1,
        sectionTitle: "2. Vector Index Access Control & Tenant Isolation",
        pageNumber: 2,
        tokenCount: 116,
        hash: "sha256:3e9d2b7a8c",
        metadata: { clause: "GDPR Art. 32", store: "shared-pgvector" },
        content:
          "Embeddings generated from the previous 24 months of support tickets are written into a single shared vector namespace across all EU and non-EU support queues. Retrieval queries apply a soft metadata preference for regional language, but do not enforce hard tenant, brand, or role-based ACL filters inside the database prior to returning top-k context chunks to the prompt.",
      },
      {
        id: "chk-gdp-03",
        index: 2,
        sectionTitle: "3. Lawful Basis & Purpose Limitation",
        pageNumber: 3,
        tokenCount: 102,
        hash: "sha256:9b1f6c3e2a",
        metadata: { clause: "GDPR Art. 6(1)(f) & Art. 5(1)(b)" },
        content:
          "Kestrel Commerce relies on legitimate interests (Article 6(1)(f)) to index resolved support records for agent efficiency. However, the Legitimate Interests Assessment (LIA) referenced in Appendix A has not been completed, and customers receive no opt-out mechanism preventing their closed dispute correspondence from appearing as few-shot examples in unrelated inquiries.",
      },
      {
        id: "chk-gdp-04",
        index: 3,
        sectionTitle: "4. Cross-Border Data Transfers",
        pageNumber: 4,
        tokenCount: 109,
        hash: "sha256:4d7e8a2c5f",
        metadata: { clause: "GDPR Chapter V" },
        content:
          "Embedding generation runs within an EU-hosted inference cluster in Dublin (eu-west-1), while reranking fallback calls route to a primary US-East endpoint during EU capacity spikes exceeding 85% GPU utilization. Standard Contractual Clauses (Module 2) are executed, but no Transfer Impact Assessment documents supplementary technical encryption measures for the fallback path.",
      },
      {
        id: "chk-gdp-05",
        index: 4,
        sectionTitle: "5. Data Subject Rights & Erasure Propagation",
        pageNumber: 5,
        tokenCount: 107,
        hash: "sha256:7a4c1d9e3b",
        metadata: { clause: "GDPR Art. 17" },
        content:
          "When a customer submits an Article 17 erasure request, the core CRM deletes the ticket row within 72 hours. The downstream RAG ingestion pipeline runs incremental additions nightly but lacks a tombstone deletion job, meaning deleted customer ticket embeddings remain searchable inside the vector index until the next manual full-corpus rebuild.",
      },
      {
        id: "chk-gdp-06",
        index: 5,
        sectionTitle: "6. Prompt Injection & Output Grounding",
        pageNumber: 6,
        tokenCount: 94,
        hash: "sha256:2c8e5f1a6d",
        metadata: { clause: "Security Controls" },
        content:
          "Draft replies include inline links to source knowledge-base articles and are blocked from autonomous sending; a human support specialist must edit or approve every outgoing message. Output filters run regex checks for IBANs and payment card numbers before rendering drafts in the agent console.",
      },
      {
        id: "chk-gdp-07",
        index: 6,
        sectionTitle: "7. Special Category Data Handling",
        pageNumber: 7,
        tokenCount: 99,
        hash: "sha256:5f3b0d7c4e",
        metadata: { clause: "GDPR Art. 9" },
        content:
          "Occasional product-safety and accessibility tickets reference health conditions or mobility requirements volunteered by consumers. Current ingestion sanitizes payment numbers only and does not run named-entity recognition (NER) scrubbing or classifier gating to quarantine potential Article 9 special category text before embedding.",
      },
    ],
    verdict: {
      reviewId: "rev-gdpr-dpia-003",
      documentId: "doc-support-rag-dpia-2026",
      documentTitle: "GDPR Article 35 DPIA — Customer Support RAG Copilot",
      decision: "needs_revision",
      riskScore: 68,
      summary:
        "The copilot design appropriately preserves human-in-the-loop sending and payment regex filters, but introduces unacceptable cross-customer disclosure risk through a shared vector namespace lacking hard ACL filtering. Missing Article 17 erasure propagation, unquarantined Article 9 content, and an undocumented US reranking fallback path must be resolved before rollout.",
      frameworksChecked: ["GDPR", "EU AI Act"],
      modelId: "compliance-auditor-v2.4",
      groundednessScore: 0.96,
      reviewedAt: "2026-12-15T16:40:00Z",
      reviewerNotes:
        "High likelihood of cross-tenant PII leakage if deployed as specified; block go-live until ACL enforcement and erasure pipeline are verified.",
      findings: [
        {
          id: "fnd-gdp-001",
          ruleCode: "GDPR-ART32-01",
          framework: "GDPR",
          severity: "critical",
          status: "open",
          title: "Shared Vector Index Lacks Hard Tenant and ACL Filtering",
          description:
            "Retrieving unredacted historical support tickets from a single shared namespace with only a soft language preference allows agents and LLM drafts to inadvertently surface another customer's PII or another brand's ticket history.",
          recommendation:
            "Enforce mandatory row-level / namespace tenant, brand, and queue ACL filters inside pgvector queries before similarity ranking, and strip direct customer identifiers before embedding.",
          confidence: 0.98,
          citedChunkIds: ["chk-gdp-02", "chk-gdp-01"],
          excerpt:
            "do not enforce hard tenant, brand, or role-based ACL filters inside the database prior to returning top-k context chunks to the prompt.",
          createdAt: "2026-12-15T16:36:15Z",
          updatedAt: "2026-12-15T16:40:00Z",
        },
        {
          id: "fnd-gdp-002",
          ruleCode: "GDPR-ART17-02",
          framework: "GDPR",
          severity: "high",
          status: "open",
          title: "Erasure Requests Are Not Propagated to Vector Embeddings",
          description:
            "Deleting rows from the CRM without cascading tombstones to the vector index leaves personal data searchable indefinitely until a manual rebuild, violating GDPR Article 17(1) erasure obligations.",
          recommendation:
            "Subscribe the RAG pipeline to CRM deletion events and execute hard deletes on corresponding vector chunks within 24 hours, emitting auditable deletion confirmations.",
          confidence: 0.96,
          citedChunkIds: ["chk-gdp-05"],
          excerpt:
            "The downstream RAG ingestion pipeline runs incremental additions nightly but lacks a tombstone deletion job, meaning deleted customer ticket embeddings remain searchable inside the vector index until the next manual full-corpus rebuild.",
          createdAt: "2026-12-15T16:37:00Z",
          updatedAt: "2026-12-15T16:40:00Z",
        },
        {
          id: "fnd-gdp-003",
          ruleCode: "GDPR-ART9-01",
          framework: "GDPR",
          severity: "medium",
          status: "open",
          title: "Unfiltered Special Category Health Data in Support Corpus",
          description:
            "Tickets describing product injuries or accessibility needs may contain Article 9 health data. Relying solely on payment card regex fails to prevent special category data from entering the embedding store.",
          recommendation:
            "Deploy a pre-embedding PII/PHI NER scrubbing step and automatically exclude tickets tagged as accessibility, injury, or legal escalation from RAG indexing.",
          confidence: 0.91,
          citedChunkIds: ["chk-gdp-07"],
          excerpt:
            "Current ingestion sanitizes payment numbers only and does not run named-entity recognition (NER) scrubbing or classifier gating to quarantine potential Article 9 special category text before embedding.",
          createdAt: "2026-12-15T16:37:44Z",
          updatedAt: "2026-12-15T16:40:00Z",
        },
        {
          id: "fnd-gdp-004",
          ruleCode: "GDPR-CH5-03",
          framework: "GDPR",
          severity: "medium",
          status: "open",
          title: "US Reranking Fallback Lacks Transfer Impact Assessment",
          description:
            "Burst failover to a US-East reranker exposes EU support payloads to cross-border transfers without a documented Transfer Impact Assessment evaluating supplementary encryption and pseudonymization.",
          recommendation:
            "Pin reranking failover strictly to an EU secondary region (e.g. eu-central-1) or complete a formal TIA with pseudonymized token-only payloads before enabling US failover.",
          confidence: 0.9,
          citedChunkIds: ["chk-gdp-04"],
          excerpt:
            "Standard Contractual Clauses (Module 2) are executed, but no Transfer Impact Assessment documents supplementary technical encryption measures for the fallback path.",
          createdAt: "2026-12-15T16:38:21Z",
          updatedAt: "2026-12-15T16:40:00Z",
        },
        {
          id: "fnd-gdp-005",
          ruleCode: "GDPR-ART6-04",
          framework: "GDPR",
          severity: "low",
          status: "open",
          title: "Incomplete Legitimate Interests Assessment in Appendix A",
          description:
            "Relying on Article 6(1)(f) without finalizing the three-part balancing test (purpose, necessity, balancing) leaves the lawful basis documentation incomplete.",
          recommendation:
            "Finalize and sign Appendix A LIA with DPO approval, specifying retention limits and evaluating why anonymized synthetic templates are insufficient.",
          confidence: 0.87,
          citedChunkIds: ["chk-gdp-03"],
          excerpt:
            "the Legitimate Interests Assessment (LIA) referenced in Appendix A has not been completed, and customers receive no opt-out mechanism preventing their closed dispute correspondence from appearing as few-shot examples in unrelated inquiries.",
          createdAt: "2026-12-15T16:39:10Z",
          updatedAt: "2026-12-15T16:40:00Z",
        },
      ],
    },
  },
  {
    id: "rev-credit-scoring-004",
    documentId: "doc-credscore-policy-2026",
    documentTitle: "Automated Credit Scoring Model Governance Policy",
    documentType: "Governance Policy",
    framework: "SR 11-7",
    status: "completed",
    decision: "rejected",
    riskScore: 86,
    findingCount: 5,
    criticalCount: 2,
    chunkCount: 6,
    submittedBy: "Tomasz Zielinski, Head of Credit Risk Modeling (Vanguard Lending)",
    submittedAt: "2026-12-12T13:20:00Z",
    updatedAt: "2026-12-13T17:15:00Z",
    chunks: [
      {
        id: "chk-crd-01",
        index: 0,
        sectionTitle: "1. Decision Authority & Model Scope",
        pageNumber: 1,
        tokenCount: 102,
        hash: "sha256:8d1e4f2c9a",
        metadata: { clause: "Policy §1.1", framework: "SR 11-7" },
        content:
          "CreditPulse v5.0 automates underwriting approvals, credit limit assignments, and adverse pricing decisions for unsecured consumer loans up to $45,000. Decisions below a composite score of 580 are issued automatically without credit officer review.",
      },
      {
        id: "chk-crd-02",
        index: 1,
        sectionTitle: "2. Independent Model Validation",
        pageNumber: 2,
        tokenCount: 106,
        hash: "sha256:4c9b2a7d1e",
        metadata: { clause: "Policy §3.2", framework: "SR 11-7" },
        content:
          "Due to aggressive Q1 product launch deadlines, the primary model development team performed self-validation using an internal holdout split. An independent second-line validation review under SR 11-7 is scheduled conditionally for Q3 2027, nine months after production origination begins.",
      },
      {
        id: "chk-crd-03",
        index: 2,
        sectionTitle: "3. Adverse Action Reason Codes",
        pageNumber: 3,
        tokenCount: 112,
        hash: "sha256:1f6a8c3d5b",
        metadata: { clause: "Policy §4.4", framework: "ECOA" },
        content:
          "When applicants are declined by the gradient-boosted ensemble, the servicing engine maps outputs to two static generic reason codes: 'Internal credit policy criteria not met' and 'Insufficient scoring threshold.' Individual principal factors driving the specific decline are not exported to the adverse action notice generator.",
      },
      {
        id: "chk-crd-04",
        index: 3,
        sectionTitle: "4. Alternative Feature Governance",
        pageNumber: 4,
        tokenCount: 104,
        hash: "sha256:7e3c5b9a2d",
        metadata: { clause: "Policy §5.1", framework: "ECOA" },
        content:
          "Behavioral features ingested into v5.0 include device operating system, browser session duration, ZIP+4 postal cluster default rates, and educational institution domain tier. Proxy correlation testing against race, national origin, and age benchmarks was waived during the prototype phase.",
      },
      {
        id: "chk-crd-05",
        index: 4,
        sectionTitle: "5. Champion-Challenger Monitoring",
        pageNumber: 5,
        tokenCount: 91,
        hash: "sha256:3a8d1f6e4c",
        metadata: { clause: "Policy §6.2", framework: "SR 11-7" },
        content:
          "Monthly Population Stability Index (PSI) and Kolmogorov-Smirnov (KS) metrics compare live score distributions against the 2024 development baseline. Alerts exceeding PSI 0.25 trigger a Slack notification to the Credit Modeling lead with a 15-business-day investigation SLA.",
      },
      {
        id: "chk-crd-06",
        index: 5,
        sectionTitle: "6. Change Management & Rollback",
        pageNumber: 6,
        tokenCount: 94,
        hash: "sha256:9f4b7e2a8d",
        metadata: { clause: "Policy §7.1", framework: "SR 11-7" },
        content:
          "Retraining jobs run on a quarterly cadence using newly matured 120-day delinquency labels. Model artifacts are promoted directly to production once AUC improves by 0.005 over the champion model, without requiring Model Risk Committee sign-off for incremental coefficient shifts.",
      },
    ],
    verdict: {
      reviewId: "rev-credit-scoring-004",
      documentId: "doc-credscore-policy-2026",
      documentTitle: "Automated Credit Scoring Model Governance Policy",
      decision: "rejected",
      riskScore: 86,
      summary:
        "Rejected due to two critical regulatory violations: generic ECOA adverse action codes that fail to state specific principal reasons for denial, and deploying a high-impact consumer credit model with unvalidated proxy features (ZIP+4, device OS, education tier) prior to independent SR 11-7 validation. Must be redesigned before resubmission.",
      frameworksChecked: ["SR 11-7", "ECOA", "EU AI Act"],
      modelId: "compliance-auditor-v2.4",
      groundednessScore: 0.97,
      reviewedAt: "2026-12-13T17:15:00Z",
      reviewerNotes:
        "Escalated to Chief Risk Officer and Fair Lending Counsel. Production deployment strictly blocked.",
      findings: [
        {
          id: "fnd-crd-001",
          ruleCode: "ECOA-REG-B-01",
          framework: "ECOA",
          severity: "critical",
          status: "open",
          title: "Generic Adverse Action Notices Violate Regulation B Specificity",
          description:
            "Regulation B (12 CFR §1002.9) prohibits vague catch-all reasons for credit denial. Returning 'Internal credit policy criteria not met' prevents applicants from understanding or disputing material underwriting factors.",
          recommendation:
            "Compute local SHAP/reason-code attributions mapped directly to validated, applicant-actionable principal reasons (up to four specific factors) for every adverse action notice.",
          confidence: 0.99,
          citedChunkIds: ["chk-crd-03"],
          excerpt:
            "the servicing engine maps outputs to two static generic reason codes: 'Internal credit policy criteria not met' and 'Insufficient scoring threshold.' Individual principal factors driving the specific decline are not exported to the adverse action notice generator.",
          createdAt: "2026-12-13T17:11:02Z",
          updatedAt: "2026-12-13T17:15:00Z",
        },
        {
          id: "fnd-crd-002",
          ruleCode: "ECOA-FAIR-LEND-02",
          framework: "ECOA",
          severity: "critical",
          status: "open",
          title: "High-Risk Proxy Features Shipped Without Fair Lending Testing",
          description:
            "ZIP+4 cluster default rates, device OS, and educational institution domain tier are well-documented proxies for protected classes. Waiving proxy correlation and disparate impact testing exposes the lender to severe fair lending enforcement risk.",
          recommendation:
            "Remove non-causal demographic proxy features and execute formal fair lending BISG/disparate-impact testing plus Less Discriminatory Alternative (LDA) searches prior to any credit decisioning use.",
          confidence: 0.98,
          citedChunkIds: ["chk-crd-04"],
          excerpt:
            "Behavioral features ingested into v5.0 include device operating system, browser session duration, ZIP+4 postal cluster default rates, and educational institution domain tier. Proxy correlation testing against race, national origin, and age benchmarks was waived during the prototype phase.",
          createdAt: "2026-12-13T17:12:14Z",
          updatedAt: "2026-12-13T17:15:00Z",
        },
        {
          id: "fnd-crd-003",
          ruleCode: "SR11-7-VAL-01",
          framework: "SR 11-7",
          severity: "high",
          status: "open",
          title: "Self-Validation Replaces Mandatory Independent Review",
          description:
            "Under Federal Reserve SR 11-7, effective challenge requires validation performed by staff independent of model development before production deployment—deferring validation nine months post-launch fails supervisory expectations.",
          recommendation:
            "Block production release until independent Second Line of Defense Model Risk Management completes conceptual soundness, outcome analysis, and sensitivity testing.",
          confidence: 0.97,
          citedChunkIds: ["chk-crd-02"],
          excerpt:
            "the primary model development team performed self-validation using an internal holdout split. An independent second-line validation review under SR 11-7 is scheduled conditionally for Q3 2027, nine months after production origination begins.",
          createdAt: "2026-12-13T17:13:05Z",
          updatedAt: "2026-12-13T17:15:00Z",
        },
        {
          id: "fnd-crd-004",
          ruleCode: "SR11-7-CHG-03",
          framework: "SR 11-7",
          severity: "high",
          status: "open",
          title: "Automated Retraining Promotes Models Without Committee Sign-Off",
          description:
            "Promoting retrained artifacts strictly on a 0.005 AUC delta bypasses governance review for approval rate shifts, calibration drift, and fair lending stability.",
          recommendation:
            "Require gated staging approval from Model Risk Committee and Fair Lending Officer before any retrained weights replace the champion model in production.",
          confidence: 0.93,
          citedChunkIds: ["chk-crd-06"],
          excerpt:
            "Model artifacts are promoted directly to production once AUC improves by 0.005 over the champion model, without requiring Model Risk Committee sign-off for incremental coefficient shifts.",
          createdAt: "2026-12-13T17:13:52Z",
          updatedAt: "2026-12-13T17:15:00Z",
        },
        {
          id: "fnd-crd-005",
          ruleCode: "SR11-7-MON-04",
          framework: "SR 11-7",
          severity: "medium",
          status: "open",
          title: "15-Business-Day Drift Investigation Window Is Too Slow",
          description:
            "Allowing three calendar weeks after a severe PSI breach (>0.25) permits substantial mispriced or biased origination volume to accumulate before intervention.",
          recommendation:
            "Define automatic fallback routing to manual underwriting for affected segments when PSI exceeds 0.25 and reduce root-cause SLA to 5 business days.",
          confidence: 0.88,
          citedChunkIds: ["chk-crd-05"],
          excerpt:
            "Alerts exceeding PSI 0.25 trigger a Slack notification to the Credit Modeling lead with a 15-business-day investigation SLA.",
          createdAt: "2026-12-13T17:14:28Z",
          updatedAt: "2026-12-13T17:15:00Z",
        },
      ],
    },
  },
  {
    id: "rev-healthcare-rag-005",
    documentId: "doc-carepath-hipaa-2026",
    documentTitle: "Healthcare RAG Governance Spec — CarePath Triage Assistant",
    documentType: "Governance Specification",
    framework: "HIPAA",
    status: "completed",
    decision: "approved_with_conditions",
    riskScore: 39,
    findingCount: 4,
    criticalCount: 0,
    chunkCount: 6,
    submittedBy: "Dr. Priya Ramanathan, CMIO (Harborview Health Network)",
    submittedAt: "2026-12-10T09:15:00Z",
    updatedAt: "2026-12-11T15:00:00Z",
    chunks: [
      {
        id: "chk-hip-01",
        index: 0,
        sectionTitle: "1. Clinical Workflow & Advisory Boundary",
        pageNumber: 1,
        tokenCount: 98,
        hash: "sha256:5e2d8a4b7c",
        metadata: { clause: "Spec §1.2", standard: "HIPAA" },
        content:
          "CarePath Triage Assistant retrieves peer-reviewed nursing protocols and Harborview formulary guidelines to assist registered triage nurses during intake calls. The system operates purely in advisory mode and cannot write orders, alter acuity scores, or dispatch patient advice without clinician confirmation.",
      },
      {
        id: "chk-hip-02",
        index: 1,
        sectionTitle: "2. Business Associate Agreement & PHI Boundary",
        pageNumber: 2,
        tokenCount: 109,
        hash: "sha256:2b7c9e1f3a",
        metadata: { clause: "Spec §2.1", standard: "45 CFR §164.504" },
        content:
          "All inference endpoints operate inside a dedicated VPC covered by executed HIPAA Business Associate Agreements (BAAs) with both the cloud provider and the model host. Optional observability tracing used by developers during beta testing forwards anonymized latency metrics plus truncated user prompt snippets to an external telemetry vendor that is not currently listed on the BAA register.",
      },
      {
        id: "chk-hip-03",
        index: 2,
        sectionTitle: "3. Minimum Necessary PHI De-Identification",
        pageNumber: 3,
        tokenCount: 101,
        hash: "sha256:7d4f1a8c2e",
        metadata: { clause: "Spec §3.3", standard: "45 CFR §164.502(b)" },
        content:
          "An automated Safe Harbor redaction gateway strips 18 HIPAA identifiers including medical record numbers, names, and exact birth dates before assembling retrieval queries. Residual free-text symptoms such as rare diagnoses or caregiver names are preserved inside the protected VPC session to maintain clinical relevance.",
      },
      {
        id: "chk-hip-04",
        index: 3,
        sectionTitle: "4. Audit Controls & Clinician Attribution",
        pageNumber: 4,
        tokenCount: 95,
        hash: "sha256:9c1e6b3d5f",
        metadata: { clause: "Spec §4.1", standard: "45 CFR §164.312(b)" },
        content:
          "Every retrieved protocol citation, generated draft summary, clinician override reason, and timestamp is logged immutably for six years in HIPAA-compliant WORM storage, indexed by pseudonymous encounter ID and authenticated nurse badge identifier.",
      },
      {
        id: "chk-hip-05",
        index: 4,
        sectionTitle: "5. Citation Freshness & Protocol Versioning",
        pageNumber: 5,
        tokenCount: 92,
        hash: "sha256:4a8f2d7e1c",
        metadata: { clause: "Spec §5.2", standard: "ISO 27001" },
        content:
          "Clinical guideline PDFs are approved by the Nursing Practice Council prior to ingestion. Superseding protocols trigger automated re-indexing within 24 hours, though historical chunk versions remain in the vector index tagged with a boolean 'archived' flag rather than being purged from active search views.",
      },
      {
        id: "chk-hip-06",
        index: 5,
        sectionTitle: "6. Emergency Fallback & Downtime Procedure",
        pageNumber: 6,
        tokenCount: 89,
        hash: "sha256:6b3d9c4f2a",
        metadata: { clause: "Spec §6.1", standard: "45 CFR §164.308(a)(7)" },
        content:
          "If RAG gateway latency exceeds 4 seconds or error rates cross 2%, the triage desktop automatically degrades to direct keyword search over offline local PDF manuals with zero disruption to live call handling.",
      },
    ],
    verdict: {
      reviewId: "rev-healthcare-rag-005",
      documentId: "doc-carepath-hipaa-2026",
      documentTitle: "Healthcare RAG Governance Spec — CarePath Triage Assistant",
      decision: "approved_with_conditions",
      riskScore: 39,
      summary:
        "Strong clinical boundary design, six-year immutable audit logging, and resilient offline fallback position CarePath well for safe advisory deployment. One high-severity HIPAA finding requires removing truncated prompt snippets sent to an un-BAA'd observability vendor before live patient intake calls begin.",
      frameworksChecked: ["HIPAA", "ISO 27001"],
      modelId: "compliance-auditor-v2.4",
      groundednessScore: 0.95,
      reviewedAt: "2026-12-11T15:00:00Z",
      reviewerNotes:
        "Clear for pilot launch immediately after telemetry payload sanitization is verified by InfoSec.",
      findings: [
        {
          id: "fnd-hip-001",
          ruleCode: "HIPAA-BAA-01",
          framework: "HIPAA",
          severity: "high",
          status: "open",
          title: "Prompt Snippets Exported to Vendor Outside BAA Register",
          description:
            "Free-text clinical intake prompts may contain residual PHI even after Safe Harbor regex filtering. Forwarding truncated prompt snippets to an external telemetry provider without an executed BAA creates an impermissible disclosure risk.",
          recommendation:
            "Disable prompt snippet export to external telemetry immediately (emit numeric latency, token count, and status codes only) or execute a HIPAA BAA with the telemetry vendor prior to pilot.",
          confidence: 0.97,
          citedChunkIds: ["chk-hip-02"],
          excerpt:
            "forwards anonymized latency metrics plus truncated user prompt snippets to an external telemetry vendor that is not currently listed on the BAA register.",
          createdAt: "2026-12-11T14:56:40Z",
          updatedAt: "2026-12-11T15:00:00Z",
        },
        {
          id: "fnd-hip-002",
          ruleCode: "ISO27001-A.8.10-02",
          framework: "ISO 27001",
          severity: "medium",
          status: "open",
          title: "Archived Clinical Protocols Remain Eligible in Active Retrieval",
          description:
            "Retaining superseded guideline chunks inside the active vector index with only an 'archived' metadata flag risks retrieving outdated dosing or triage rules if any query path omits the filter.",
          recommendation:
            "Move superseded protocol versions to a separate read-only audit collection so live triage retrieval queries only physically active approved guidelines.",
          confidence: 0.92,
          citedChunkIds: ["chk-hip-05"],
          excerpt:
            "historical chunk versions remain in the vector index tagged with a boolean 'archived' flag rather than being purged from active search views.",
          createdAt: "2026-12-11T14:57:30Z",
          updatedAt: "2026-12-11T15:00:00Z",
        },
        {
          id: "fnd-hip-003",
          ruleCode: "HIPAA-MIN-03",
          framework: "HIPAA",
          severity: "low",
          status: "acknowledged",
          title: "Document Residual Rare-Disease Re-Identification Risk",
          description:
            "Safe Harbor removes the 18 explicit identifiers, but free-text rare diagnosis combinations with caregiver context require formal documentation under minimum necessary review.",
          recommendation:
            "Add a brief expert-determination note to the Privacy Officer file confirming free-text clinical context remains strictly inside the BAA-covered VPC.",
          confidence: 0.85,
          citedChunkIds: ["chk-hip-03"],
          excerpt:
            "Residual free-text symptoms such as rare diagnoses or caregiver names are preserved inside the protected VPC session to maintain clinical relevance.",
          createdAt: "2026-12-11T14:58:18Z",
          updatedAt: "2026-12-11T15:00:00Z",
        },
        {
          id: "fnd-hip-004",
          ruleCode: "HIPAA-CONT-04",
          framework: "HIPAA",
          severity: "low",
          status: "resolved",
          title: "Verify Quarterly Downtime Drill for Offline PDF Fallback",
          description:
            "Automatic failover to local manuals is well-architected, and its operational readiness should be validated through recurring nurse downtime exercises.",
          recommendation:
            "Record quarterly tabletop drill completion timestamps in the Hospital Emergency Operations binder.",
          confidence: 0.84,
          citedChunkIds: ["chk-hip-06"],
          excerpt:
            "the triage desktop automatically degrades to direct keyword search over offline local PDF manuals with zero disruption to live call handling.",
          createdAt: "2026-12-11T14:59:05Z",
          updatedAt: "2026-12-11T15:00:00Z",
        },
      ],
    },
  },
  {
    id: "rev-model-card-006",
    documentId: "doc-atlas-docparser-card-2026",
    documentTitle: "Model Card & Bias Audit — Atlas Invoice Parser v2.8",
    documentType: "Model Card",
    framework: "ISO 27001",
    status: "completed",
    decision: "approved",
    riskScore: 18,
    findingCount: 3,
    criticalCount: 0,
    chunkCount: 6,
    submittedBy: "Hannah Lindqvist, Principal ML Engineer (FjordPay)",
    submittedAt: "2026-12-09T11:30:00Z",
    updatedAt: "2026-12-09T17:45:00Z",
    chunks: [
      {
        id: "chk-mdl-01",
        index: 0,
        sectionTitle: "1. Model Summary & Narrow Task Scope",
        pageNumber: 1,
        tokenCount: 96,
        hash: "sha256:3c9e1d7a4b",
        metadata: { clause: "Card §1", version: "2.8.1" },
        content:
          "Atlas Invoice Parser v2.8 is a multimodal extraction model that parses structured vendor invoices, purchase orders, and credit memos into JSON line items for accounts payable reconciliation. It makes no credit, employment, or consumer eligibility decisions and operates exclusively inside FjordPay EU finance operations.",
      },
      {
        id: "chk-mdl-02",
        index: 1,
        sectionTitle: "2. Evaluation Benchmarks & Language Coverage",
        pageNumber: 2,
        tokenCount: 103,
        hash: "sha256:7f2b5a8c1d",
        metadata: { clause: "Card §3", benchmark: "inv-eu-gold-12k" },
        content:
          "Across a held-out gold set of 12,400 invoices spanning 11 European languages, field-level exact-match F1 reaches 98.4% on invoice totals and 97.9% on IBAN extraction. Minor accuracy degradation (94.1% F1) is observed on low-DPI thermal receipts scanned below 150 DPI and handwritten VAT adjustments.",
      },
      {
        id: "chk-mdl-03",
        index: 2,
        sectionTitle: "3. Human Verification Thresholds",
        pageNumber: 3,
        tokenCount: 94,
        hash: "sha256:1a6d4e9f2c",
        metadata: { clause: "Card §4" },
        content:
          "Any extracted field with calibrated confidence below 0.96, or any invoice total exceeding €10,000, is routed automatically to an accounts payable clerk with side-by-side bounding-box highlights for manual confirmation before ERP ledger posting.",
      },
      {
        id: "chk-mdl-04",
        index: 3,
        sectionTitle: "4. Supply Chain & Weight Integrity",
        pageNumber: 4,
        tokenCount: 97,
        hash: "sha256:8b4c2f7a5e",
        metadata: { clause: "Card §5", standard: "ISO 27001 A.8.28" },
        content:
          "Container images and safetensors weight manifests are signed with Sigstore Cosign in CI and verified by admission controllers prior to Kubernetes deployment. Dependency SBOMs in CycloneDX format are generated per release and scanned daily for high-severity CVEs.",
      },
      {
        id: "chk-mdl-05",
        index: 4,
        sectionTitle: "5. Carbon Footprint & Training Lineage",
        pageNumber: 5,
        tokenCount: 88,
        hash: "sha256:4d1f8c3b6a",
        metadata: { clause: "Card §6" },
        content:
          "Fine-tuning consumed 410 H100 GPU-hours powered by 100% hydroelectric Nordic grid capacity in Stockholm (eu-north-1). Dataset lineage hashes are recorded in MLflow, although the public summary appendix omits the exact base-model pre-training cutoff date.",
      },
      {
        id: "chk-mdl-06",
        index: 5,
        sectionTitle: "6. Known Limitations & Release Approval",
        pageNumber: 6,
        tokenCount: 85,
        hash: "sha256:6e7a3d2f9c",
        metadata: { clause: "Card §7" },
        content:
          "The model is unsupported for right-to-left scripts and multi-currency split tax tables exceeding three VAT jurisdictions on a single page. Release sign-off was completed jointly by Finance Operations, ML Reliability, and Information Security.",
      },
    ],
    verdict: {
      reviewId: "rev-model-card-006",
      documentId: "doc-atlas-docparser-card-2026",
      documentTitle: "Model Card & Bias Audit — Atlas Invoice Parser v2.8",
      decision: "approved",
      riskScore: 18,
      summary:
        "Low-risk internal extraction system with strong supply-chain signing (Cosign + CycloneDX SBOM), comprehensive multi-language evaluation, and conservative human review thresholds. Three minor documentation enhancements are noted for the next minor version.",
      frameworksChecked: ["ISO 27001", "EU AI Act"],
      modelId: "compliance-auditor-v2.4",
      groundednessScore: 0.96,
      reviewedAt: "2026-12-09T17:45:00Z",
      reviewerNotes:
        "Approved for production rollout across EU finance subsidiaries.",
      findings: [
        {
          id: "fnd-mdl-001",
          ruleCode: "ISO27001-DOC-01",
          framework: "ISO 27001",
          severity: "medium",
          status: "acknowledged",
          title: "Lower Extraction F1 on Low-DPI Thermal Receipts",
          description:
            "Field exact-match accuracy drops from 98.4% to 94.1% on scans under 150 DPI and handwritten VAT adjustments, increasing manual rework likelihood.",
          recommendation:
            "Enforce an upload DPI warning banner and pre-route handwritten VAT documents straight to accounts payable review regardless of raw token confidence.",
          confidence: 0.91,
          citedChunkIds: ["chk-mdl-02"],
          excerpt:
            "Minor accuracy degradation (94.1% F1) is observed on low-DPI thermal receipts scanned below 150 DPI and handwritten VAT adjustments.",
          createdAt: "2026-12-09T17:42:10Z",
          updatedAt: "2026-12-09T17:45:00Z",
        },
        {
          id: "fnd-mdl-002",
          ruleCode: "EU-AIA-ART53-02",
          framework: "EU AI Act",
          severity: "low",
          status: "open",
          title: "Base-Model Pre-Training Cutoff Date Omitted",
          description:
            "While dataset lineage hashes are tracked internally, the summary appendix omits the upstream base model knowledge cutoff date used for fine-tuning.",
          recommendation:
            "Include the base model identifier, version, and pre-training cutoff date in Card §6 for complete lineage traceability.",
          confidence: 0.86,
          citedChunkIds: ["chk-mdl-05"],
          excerpt:
            "the public summary appendix omits the exact base-model pre-training cutoff date.",
          createdAt: "2026-12-09T17:43:15Z",
          updatedAt: "2026-12-09T17:45:00Z",
        },
        {
          id: "fnd-mdl-003",
          ruleCode: "ISO27001-UX-03",
          framework: "ISO 27001",
          severity: "low",
          status: "resolved",
          title: "Unsupported Multi-Currency Guardrail Check",
          description:
            "Invoices spanning more than three VAT jurisdictions are documented as out of scope; automated detection helps prevent silent mis-parsing.",
          recommendation:
            "Verify the ingestion pre-flight classifier flags invoices containing more than three distinct tax rates for manual handling.",
          confidence: 0.83,
          citedChunkIds: ["chk-mdl-06"],
          excerpt:
            "The model is unsupported for right-to-left scripts and multi-currency split tax tables exceeding three VAT jurisdictions on a single page.",
          createdAt: "2026-12-09T17:44:02Z",
          updatedAt: "2026-12-09T17:45:00Z",
        },
      ],
    },
  },
];

export const MOCK_REVIEWS: Record<string, ReviewRecord> = Object.fromEntries(
  REVIEW_RECORDS.map((record) => [record.id, record])
);

export const MOCK_REVIEWS_QUEUE: ReviewQueueItem[] = REVIEW_RECORDS.map(
  (record) => ({
    id: record.id,
    documentTitle: record.documentTitle,
    documentType: record.documentType,
    framework: record.framework,
    status: record.status,
    decision: record.decision,
    riskScore: record.riskScore,
    findingCount: record.verdict.findings.length,
    criticalCount: record.verdict.findings.filter(
      (finding) => finding.severity === "critical"
    ).length,
    chunkCount: record.chunks.length,
    submittedBy: record.submittedBy,
    submittedAt: record.submittedAt,
    updatedAt: record.updatedAt,
  })
);

export function getMockReviewById(id: string): ReviewRecord | undefined {
  return MOCK_REVIEWS[id];
}

export function getMockQueueStats(): QueueStats {
  const totalReviews = MOCK_REVIEWS_QUEUE.length;
  const completedReviews = MOCK_REVIEWS_QUEUE.filter(
    (item) => item.status === "completed"
  ).length;
  const pendingReviews = MOCK_REVIEWS_QUEUE.filter(
    (item) => item.status === "queued" || item.status === "processing"
  ).length;
  const totalRisk = MOCK_REVIEWS_QUEUE.reduce(
    (sum, item) => sum + item.riskScore,
    0
  );
  const averageRiskScore =
    totalReviews > 0 ? Math.round((totalRisk / totalReviews) * 10) / 10 : 0;
  const totalFindings = MOCK_REVIEWS_QUEUE.reduce(
    (sum, item) => sum + item.findingCount,
    0
  );
  const criticalFindings = MOCK_REVIEWS_QUEUE.reduce(
    (sum, item) => sum + item.criticalCount,
    0
  );
  const needsActionCount = MOCK_REVIEWS_QUEUE.filter(
    (item) =>
      item.decision === "needs_revision" || item.decision === "rejected"
  ).length;
  const approvedCount = MOCK_REVIEWS_QUEUE.filter(
    (item) =>
      item.decision === "approved" ||
      item.decision === "approved_with_conditions"
  ).length;

  const frameworkBreakdown: Record<string, number> = {};
  for (const item of MOCK_REVIEWS_QUEUE) {
    frameworkBreakdown[item.framework] =
      (frameworkBreakdown[item.framework] ?? 0) + 1;
  }

  return {
    totalReviews,
    completedReviews,
    pendingReviews,
    averageRiskScore,
    totalFindings,
    criticalFindings,
    needsActionCount,
    approvedCount,
    frameworkBreakdown,
  };
}
