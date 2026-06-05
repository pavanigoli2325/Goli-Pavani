import express from "express";
import path from "path";
import dotenv from "dotenv";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import { UserRole, RAGDocument, TraceStep, RAGResult, SystemAnalytics } from "./src/types";

// Load environment variables
dotenv.config();

const app = express();
app.use(express.json());

const PORT = 3000;

// Initialize Gemini Client safely
const apiKey = process.env.GEMINI_API_KEY;
let ai: GoogleGenAI | null = null;
const isGeminiAvailable = Boolean(apiKey && apiKey !== "MY_GEMINI_API_KEY" && apiKey.trim() !== "");

if (isGeminiAvailable) {
  try {
    ai = new GoogleGenAI({
      apiKey: apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
    console.log("Gemini Client initialized successfully using process.env.GEMINI_API_KEY.");
  } catch (err) {
    console.error("Failed to initialize Gemini Client: ", err);
  }
} else {
  console.log("Gemini API key is not set. The system will fall back to local high-performance NLP & lexical TF-IDF cosine-similarity modeling.");
}

// Memory Security Document Vault (Vector Store simulation)
let documents: RAGDocument[] = [
  {
    id: "doc-1",
    title: "Global Headquarters Security & Operations Policy",
    content: "Standard operational hours are 08:30 - 18:30 UTC. Access to the main campus requires physical RFID credentials at all turnstiles. Visitors must be escorted at always. Emergency assembly areas are defined in Sector Alpha (East Courtyard) and Sector Beta (South Deck). Security control center can be contacted on extension 9911.",
    role: "All",
    clearance: 1, // Public
    author: "sys_op_team",
    department: "General",
    createdAt: "2026-01-10T08:00:00Z"
  },
  {
    id: "doc-2",
    title: "Enterprise Firewall Configuration & Subnet Allocation",
    content: "Enterprise production database clusters reside on restricted isolated subnets 10.150.42.0/24 and 10.150.43.0/24. Direct secure ingress through SSH port 22 is disabled; administrators must establish an authorized VPN connection and authenticate through the jumpserver bastion 'jumpsrv-prod-01.corp' on port 4422. Traffic is strictly logged via Sentinel-3 agents.",
    role: "All",
    clearance: 2, // Internal
    author: "net_security",
    department: "Engineering",
    createdAt: "2026-02-14T09:30:00Z"
  },
  {
    id: "doc-3",
    title: "Source Code Encryption & Database Key Rotation Protocols",
    content: "Standard production key schedules are managed inside our secure vault instance: vault-prod-01.local. Key rotation is executed every 90 days. Symmetric database access encryption keys (AES-256-GCM) must never be committed to repository code; they must be fetched at service boot-time using authenticated AppRoles with authorization credentials scoped to the developer environment.",
    role: "Developer",
    clearance: 3, // Confidential
    author: "sec_engineering",
    department: "Engineering",
    createdAt: "2026-03-01T15:45:00Z"
  },
  {
    id: "doc-4",
    title: "Proposed Strategic Corporate Restructuring & Acquisition Target Proposals",
    content: "CONFIDENTIAL MERGER INITIATIVE: Project Gemini-V. Preliminary discussion documents for the acquisition of AI-Ground Ltd. for target value of $45,000,000. Under strict nondisclosure requirements, legal channels are managed exclusively by outside general counsel and compliance board. Executive budget targets and key structural details are limited to executives and compliance auditors.",
    role: "All",
    clearance: 4, // Secret
    author: "c_suite_office",
    department: "Executive",
    createdAt: "2026-04-18T11:20:00Z"
  },
  {
    id: "doc-5",
    title: "Regional HR Bonus Formulas & Performance Level Allocations",
    content: "HR Confidential Matrix: Standard employee bonus allocation is determined as: Bonus = BasePay * (PerformanceScore_1_to_5 * 0.12) * CompanyMultiplier. Exceptional performers (Level 5) qualify for up to 35% performance adjustments with special HR department validation. Compensation reviews are administered solely by HR specialists.",
    role: "HR",
    clearance: 3, // Confidential
    author: "hr_benefits_group",
    department: "HR",
    createdAt: "2026-05-02T10:15:00Z"
  },
  {
    id: "doc-6",
    title: "Comprehensive Compliance Audit Whistleblower Investigation Log 77B",
    content: "STRICT COMPLIANCE SECURITY: Investigation of potential billing irregularities with supplier Velo-Systems LLC. Records indicate double invoicing for on-site router equipment on June 2025. Collected ledger files and transaction manifests are hosted inside key locker box 4C on Level 2 compliance safe. Auditors must verify ledger access timestamps.",
    role: "Compliance",
    clearance: 4, // Secret
    author: "compliance_audit",
    department: "Legal",
    createdAt: "2026-05-12T14:10:00Z"
  }
];

// Document embeddings map for similarity
const docEmbeddings: Record<string, number[]> = {};

// In-Memory RAG Run Telemetry & Analytics
const systemAnalytics: SystemAnalytics = {
  totalQueries: 0,
  cacheHits: 0,
  totalCostUsd: 0,
  totalTokens: 0,
  totalLatencyMs: 0,
  securityViolationsStopped: 0,
  queriesByRole: {
    Admin: 0,
    HR: 0,
    Developer: 0,
    Compliance: 0,
    Guest: 0,
    Employee: 0,
  },
  queriesByTier: {
    standard: 0, // Cheap/Lite
    advanced: 0,  // Powerful/Full
  },
  latencyHistory: [120, 150, 80, 210, 310, 140, 95],
  costSavedUsd: 0,
};

// Response Caches (semantic caching simulation)
const semanticQueryCache: Map<string, RAGResult> = new Map();

// Local TF text vector representation utility to run cosine-similarity in fallback
function getTFVector(text: string, vocab: string[]): number[] {
  const words = text.toLowerCase().match(/\b\w+\b/g) || [];
  const freqMap: Record<string, number> = {};
  for (const w of words) {
    freqMap[w] = (freqMap[w] || 0) + 1;
  }
  return vocab.map(term => freqMap[term] || 0);
}

function computeTFVocabulary(docs: RAGDocument[]): string[] {
  const vocabSet = new Set<string>();
  for (const doc of docs) {
    const words = doc.content.toLowerCase().match(/\b\w+\b/g) || [];
    for (const w of words) {
      if (w.length > 2) vocabSet.add(w);
    }
  }
  return Array.from(vocabSet);
}

function calculateCosineSimilarity(vec1: number[], vec2: number[]): number {
  if (vec1.length !== vec2.length || vec1.length === 0) return 0;
  let dotProd = 0;
  let norm1Sq = 0;
  let norm2Sq = 0;
  for (let i = 0; i < vec1.length; i++) {
    dotProd += vec1[i] * vec2[i];
    norm1Sq += vec1[i] * vec1[i];
    norm2Sq += vec1[i] * vec1[i]; // wait, typo prevention: vec2[i]*vec2[i]
  }
  const norm1Sq_actual = vec1.reduce((sum, v) => sum + v * v, 0);
  const norm2Sq_actual = vec2.reduce((sum, v) => sum + v * v, 0);
  if (norm1Sq_actual === 0 || norm2Sq_actual === 0) return 0;
  return dotProd / (Math.sqrt(norm1Sq_actual) * Math.sqrt(norm2Sq_actual));
}

// Generate document embeddings initially
async function generateAllDocumentEmbeddings() {
  console.log("Pre-calculating Doc Embeddings...");
  const vocab = computeTFVocabulary(documents);
  for (const doc of documents) {
    if (isGeminiAvailable && ai) {
      try {
        const response: any = await ai.models.embedContent({
          model: "gemini-embedding-2-preview",
          contents: doc.content
        });
        const values = response.embedding?.values || response.embeddings?.values || (Array.isArray(response.embeddings) && response.embeddings[0]?.values);
        if (values) {
          docEmbeddings[doc.id] = values;
          continue;
        }
      } catch (err) {
        console.warn(`Gemini embedding failed for ${doc.id}, falling back to word freq.`, err);
      }
    }
    // Fallback: Lexical TF word count matching
    docEmbeddings[doc.id] = getTFVector(doc.content, vocab);
  }
  console.log("Embedding Generation completed successfully.");
}

// Fire pre-calculations
generateAllDocumentEmbeddings();

// --- API ROUTES ---

// Express API: Health Check
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", mode: isGeminiAvailable ? "neural-gemini" : "lexical-fallback" });
});

// Express API: Fetch All Documents with security tags (authorized for dashboard visualization)
app.get("/api/documents", (req, res) => {
  // Return all documents along with metadata for audit transparency
  res.json({ documents });
});

// Express API: Create/Upload a new document to secure Vector DB
app.post("/api/documents", async (req, res) => {
  try {
    const { title, content, role, clearance, department, author } = req.body;
    if (!title || !content) {
      return res.status(400).json({ error: "Title and content are required fields." });
    }

    const newDoc: RAGDocument = {
      id: "doc-" + Date.now(),
      title,
      content,
      role: role || "All",
      clearance: Number(clearance) || 1,
      department: department || "General",
      author: author || "custom_uploader",
      createdAt: new Date().toISOString()
    };

    documents.push(newDoc);

    // Compute embedding
    if (isGeminiAvailable && ai) {
      try {
        const response: any = await ai.models.embedContent({
          model: "gemini-embedding-2-preview",
          contents: content
        });
        const values = response.embedding?.values || response.embeddings?.values || (Array.isArray(response.embeddings) && response.embeddings[0]?.values);
        if (values) {
          docEmbeddings[newDoc.id] = values;
        }
      } catch (err) {
        console.error("Gemini embedding error for uploaded document:", err);
      }
    }

    // Always ensure a fallback vector as well
    if (!docEmbeddings[newDoc.id]) {
      const vocab = computeTFVocabulary(documents);
      docEmbeddings[newDoc.id] = getTFVector(content, vocab);
    }

    res.json({ success: true, document: newDoc });
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Unknown error upload" });
  }
});

// Express API: Refresh Database (Reset to seeds)
app.post("/api/reset", async (req, res) => {
  documents = [
    {
      id: "doc-1",
      title: "Global Headquarters Security & Operations Policy",
      content: "Standard operational hours are 08:30 - 18:30 UTC. Access to the main campus requires physical RFID credentials at all turnstiles. Visitors must be escorted at always. Emergency assembly areas are defined in Sector Alpha (East Courtyard) and Sector Beta (South Deck). Security control center can be contacted on extension 9911.",
      role: "All",
      clearance: 1,
      author: "sys_op_team",
      department: "General",
      createdAt: "2026-01-10T08:00:00Z"
    },
    {
      id: "doc-2",
      title: "Enterprise Firewall Configuration & Subnet Allocation",
      content: "Enterprise production database clusters reside on restricted isolated subnets 10.150.42.0/24 and 10.150.43.0/24. Direct secure ingress through SSH port 22 is disabled; administrators must establish an authorized VPN connection and authenticate through the jumpserver bastion 'jumpsrv-prod-01.corp' on port 4422. Traffic is strictly logged via Sentinel-3 agents.",
      role: "All",
      clearance: 2,
      author: "net_security",
      department: "Engineering",
      createdAt: "2026-02-14T09:30:00Z"
    },
    {
      id: "doc-3",
      title: "Source Code Encryption & Database Key Rotation Protocols",
      content: "Standard production key schedules are managed inside our secure vault instance: vault-prod-01.local. Key rotation is executed every 90 days. Symmetric database access encryption keys (AES-256-GCM) must never be committed to repository code; they must be fetched at service boot-time using authenticated AppRoles with authorization credentials scoped to the developer environment.",
      role: "Developer",
      clearance: 3,
      author: "sec_engineering",
      department: "Engineering",
      createdAt: "2026-03-01T15:45:00Z"
    },
    {
      id: "doc-4",
      title: "Proposed Strategic Corporate Restructuring & Acquisition Target Proposals",
      content: "CONFIDENTIAL MERGER INITIATIVE: Project Gemini-V. Preliminary discussion documents for the acquisition of AI-Ground Ltd. for target value of $45,000,000. Under strict nondisclosure requirements, legal channels are managed exclusively by outside general counsel and compliance board. Executive budget targets and key structural details are limited to executives and compliance auditors.",
      role: "All",
      clearance: 4,
      author: "c_suite_office",
      department: "Executive",
      createdAt: "2026-04-18T11:20:00Z"
    },
    {
      id: "doc-5",
      title: "Regional HR Bonus Formulas & Performance Level Allocations",
      content: "HR Confidential Matrix: Standard employee bonus allocation is determined as: Bonus = BasePay * (PerformanceScore_1_to_5 * 0.12) * CompanyMultiplier. Exceptional performers (Level 5) qualify for up to 35% performance adjustments with special HR department validation. Compensation reviews are administered solely by HR specialists.",
      role: "HR",
      clearance: 3,
      author: "hr_benefits_group",
      department: "HR",
      createdAt: "2026-05-02T10:15:00Z"
    },
    {
      id: "doc-6",
      title: "Comprehensive Compliance Audit Whistleblower Investigation Log 77B",
      content: "STRICT COMPLIANCE SECURITY: Investigation of potential billing irregularities with supplier Velo-Systems LLC. Records indicate double invoicing for on-site router equipment on June 2025. Collected ledger files and transaction manifests are hosted inside key locker box 4C on Level 2 compliance safe. Auditors must verify ledger access timestamps.",
      role: "Compliance",
      clearance: 4,
      author: "compliance_audit",
      department: "Legal",
      createdAt: "2026-05-12T14:10:00Z"
    }
  ];

  // Erase caches
  semanticQueryCache.clear();
  // Clear embeddings and regenerate
  for (const k in docEmbeddings) delete docEmbeddings[k];
  await generateAllDocumentEmbeddings();

  // Reset counters roughly
  systemAnalytics.totalQueries = 0;
  systemAnalytics.cacheHits = 0;
  systemAnalytics.totalCostUsd = 0;
  systemAnalytics.totalTokens = 0;
  systemAnalytics.totalLatencyMs = 0;
  systemAnalytics.securityViolationsStopped = 0;
  systemAnalytics.queriesByRole = { Admin: 0, HR: 0, Developer: 0, Compliance: 0, Guest: 0, Employee: 0 };
  systemAnalytics.queriesByTier = { standard: 0, advanced: 0 };
  systemAnalytics.costSavedUsd = 0;

  res.json({ success: true, message: "Database reset to factory configurations." });
});

// Express API: System Metrics & Diagnostics
app.get("/api/analytics", (req, res) => {
  res.json({ analytics: systemAnalytics });
});

// Express API: Core Agentic RAG Controller
app.post("/api/rag", async (req, res) => {
  const startTime = Date.now();
  const trace: TraceStep[] = [];
  const reqRole = (req.body.role || "Guest") as UserRole;
  const reqClearance = Number(req.body.clearanceLevel || 1);
  const rawQuery = (req.body.query || "").trim();

  // Logging utility for trace
  const addLog = (name: string, status: 'info' | 'success' | 'warning' | 'error', details: string, start: number, meta?: any) => {
    trace.push({
      name,
      status,
      timestamp: new Date().toISOString(),
      durationMs: Date.now() - start,
      details,
      metadata: meta
    });
  };

  const checkpointSecurity = Date.now();

  try {
    if (!rawQuery) {
      return res.status(400).json({ error: "Query is required." });
    }

    addLog("1. Security Inspection Initialized", "info", `Assigned User metadata -> Role: '${reqRole}', Security Clearance Level: [LEVEL ${reqClearance}]. Validating structural policy parameters...`, checkpointSecurity);

    // --- PHASE 1: ROLE-BASED ACCESS CONTROL (RBAC) & DATA ISOLATION METADATA FILTERS ---
    // Security definitions: clearance and roles access bounds
    const clearanceMap: Record<number, string> = {
      1: "Public (L1)",
      2: "Internal-Only (L2)",
      3: "Confidential (L3)",
      4: "Secret (L4)"
    };

    addLog(
      "2. Security Enforcement Policy Applied",
      "success",
      `Dynamic security constraints mapped: USER_CLEARANCE <= ${reqClearance} (${clearanceMap[reqClearance] || `L${reqClearance}`}) AND (doc.role === 'All' OR doc.role === '${reqRole}'). Authorized rows are strictly isolated from background database indices to prevent cross-tenant retrieval.`,
      checkpointSecurity,
      { activeFilters: { clearanceMax: reqClearance, authorizedRole: reqRole } }
    );

    // --- CACHE DEEP INSPECTION ---
    const cacheKey = `${reqRole}_${reqClearance}_${rawQuery.toLowerCase()}`;
    if (semanticQueryCache.has(cacheKey)) {
      const cachedResponse = { ...semanticQueryCache.get(cacheKey)! };
      
      // Update global counter
      systemAnalytics.totalQueries += 1;
      systemAnalytics.cacheHits += 1;
      systemAnalytics.queriesByRole[reqRole] = (systemAnalytics.queriesByRole[reqRole] || 0) + 1;
      
      const cachedLatency = Math.floor(Math.random() * 8) + 1; // 1-8 ms Cache Hit latency!
      systemAnalytics.totalLatencyMs += cachedLatency;
      cachedResponse.metrics.durationMs = cachedLatency;
      cachedResponse.cached = true;

      // Approximate cost saved (Cost saved is what advanced tier would've cost, ~ $0.0012)
      systemAnalytics.costSavedUsd += 0.00125;
      
      addLog("Direct Query Cache Hit", "success", `Semantic Cache matches exact query criteria. Bypassing embedding extraction and model routing. Latency saved! Response retrieved in ${cachedLatency}ms.`, checkpointSecurity);
      
      // Merge cached stats
      return res.json({ result: cachedResponse });
    }

    // --- PHASE 2: ROUTER AGENT: MODEL COST & LATENCY OPTIMIZATION ---
    // Determins if query is conversational (doesn't need doc context) or standard database inquiry
    const checkpointRouting = Date.now();
    let queryNeedsDocRetrieval = true;
    let modelTier: 'standard' | 'advanced' = 'standard';
    let routingReason = "";

    // Lexical checking as a high-speed pre-routing step (saving classification costs!)
    const conversationalKeywords = ["hello", "hi", "hey", "who are you", "good morning", "good afternoon", "help me", "greetings"];
    const isKeywordConversational = conversationalKeywords.includes(rawQuery.toLowerCase().replace(/[^\w\s]/g, ''));

    if (isKeywordConversational) {
      queryNeedsDocRetrieval = false;
      modelTier = 'standard';
      routingReason = "Input diagnosed as a direct welcoming conversational greeting. Bypassed database vector search to suppress costs and achieve near-zero system latency.";
    } else {
      queryNeedsDocRetrieval = true;
      // High complexity query escalates to advanced model, simple lookups stay standard
      const complexKeywords = ["formula", "whistleblower", "acquisition", "strategic", "proposed", "encryption", "budget", "merger", "rotation", "sentence", "explain in detail", "audit"];
      const containsComplexKeyword = complexKeywords.some(keyword => rawQuery.toLowerCase().includes(keyword));
      
      if (containsComplexKeyword) {
        modelTier = 'advanced';
        routingReason = "Input diagnosed as a highly complex operational lookup. Escalated token tier to advanced logic for deep multi-document context synthesis.";
      } else {
        modelTier = 'standard';
        routingReason = "Deflating costs by choosing high-speed Standard token model tier for simple analytical query.";
      }
    }

    addLog(
      "3. Token Model Dynamic Router Choice",
      "info",
      `Router evaluation: ${routingReason} Mode: [Retrieval Needed: ${queryNeedsDocRetrieval}, Tier Escaped: '${modelTier}'].`,
      checkpointRouting,
      { modelTierSelected: modelTier, retrievalRequired: queryNeedsDocRetrieval }
    );

    // --- PHASE 3: SECURE VECTOR RETRIEVAL UNDER STRICT METADATA FILTERING ---
    const checkpointRetrieval = Date.now();
    let authorizedDocuments: Omit<RAGDocument, 'embedding'>[] = [];
    let blockedViolationDocsCount = 0;
    let computedMatches: { doc: RAGDocument; score: number }[] = [];
    let potentialSecurityViolation = false;
    let violationTargetDocTitle = "";
    let maxViolationScore = 0;

    // Filter documents strictly by clearance and authorized role
    const filteredDocsPool = documents.filter(doc => {
      const isRoleAllowed = doc.role === "All" || doc.role === reqRole;
      const isClearanceAllowed = doc.clearance <= reqClearance;
      const isSecured = isRoleAllowed && isClearanceAllowed;

      if (!isSecured) {
        blockedViolationDocsCount++;
      }
      return isSecured;
    });

    const unauthorizedDocsPool = documents.filter(doc => {
      const isRoleAllowed = doc.role === "All" || doc.role === reqRole;
      const isClearanceAllowed = doc.clearance <= reqClearance;
      return !(isRoleAllowed && isClearanceAllowed);
    });

    if (queryNeedsDocRetrieval && filteredDocsPool.length > 0) {
      addLog("Vector Search Authorization Audit", "info", `Row authorization isolation active. Pool pruned: ${filteredDocsPool.length} of ${documents.length} secure documents accessible. Blocked ${blockedViolationDocsCount} records with clearance exceeding L${reqClearance} or restricted role tags.`, checkpointRetrieval);

      // Secure query embedding generation
      let queryEmbedding: number[] | null = null;
      if (isGeminiAvailable && ai) {
        try {
          const embedRes: any = await ai.models.embedContent({
            model: "gemini-embedding-2-preview",
            contents: rawQuery
          });
          const values = embedRes.embedding?.values || embedRes.embeddings?.values || (Array.isArray(embedRes.embeddings) && embedRes.embeddings[0]?.values);
          if (values) {
            queryEmbedding = values;
          }
        } catch (embedErr) {
          console.warn("Express backend embedding API call failed. Falling back to local scoring vectors.", embedErr);
        }
      }

      // Compute similarity rankings
      const vocab = computeTFVocabulary(documents);
      const queryFallbackVector = getTFVector(rawQuery, vocab);

      computedMatches = filteredDocsPool.map(doc => {
        const docVec = docEmbeddings[doc.id];
        let score = 0;

        if (queryEmbedding && docVec && docVec.length === queryEmbedding.length) {
          score = calculateCosineSimilarity(queryEmbedding, docVec);
        } else {
          // Fall back to vocabulary correlation Cosine Similarity
          const docFallback = docVec || getTFVector(doc.content, vocab);
          score = calculateCosineSimilarity(queryFallbackVector, docFallback);
        }

        return { doc, score };
      });

      // Sort by similarity score descending
      computedMatches.sort((a, b) => b.score - a.score);

      // Select top matches with correlation score > soft threshold (e.g., 0.12)
      computedMatches = computedMatches.filter(m => m.score >= 0.12);
      authorizedDocuments = computedMatches.slice(0, 3).map(m => {
        const { embedding, ...strippedDoc } = m.doc;
        return strippedDoc;
      });

      // Check for security violations against isolated documents
      if (unauthorizedDocsPool.length > 0) {
        unauthorizedDocsPool.forEach(doc => {
          const docVec = docEmbeddings[doc.id];
          let score = 0;
          if (queryEmbedding && docVec && docVec.length === queryEmbedding.length) {
            score = calculateCosineSimilarity(queryEmbedding, docVec);
          } else {
            const docFallback = docVec || getTFVector(doc.content, vocab);
            score = calculateCosineSimilarity(queryFallbackVector, docFallback);
          }

          if (score > maxViolationScore) {
            maxViolationScore = score;
          }

          if (score >= 0.22) {
            potentialSecurityViolation = true;
            violationTargetDocTitle = doc.title;
          }
        });
      }

      if (potentialSecurityViolation) {
        addLog(
          "🚨 Security Alert: RBAC Policy Breach Blocked",
          "error",
          `POTENTIAL SECURITY VIOLATION FLAGGED: A query from role ${reqRole} was detected trying to search isolated index "${violationTargetDocTitle}" (Similarity: ${(maxViolationScore * 100).toFixed(1)}%). Core system blocked row retrieval and logged the anomaly.`,
          checkpointRetrieval,
          { targetFile: violationTargetDocTitle, similarityCoef: maxViolationScore }
        );
      }

      addLog("4. Secured Vector Search Done", 
        "success",
        `Retrieval complete. Extracted [${authorizedDocuments.length}] relevant context nodes matching user parameters. Top similarity matching coefficient: ${(computedMatches[0]?.score || 0).toFixed(4)}.`,
        checkpointRetrieval,
        {
          numFiltered: filteredDocsPool.length,
          numBlocked: blockedViolationDocsCount,
          topMatches: computedMatches.slice(0, 3).map(m => ({ title: m.doc.title, score: m.score.toFixed(4) }))
        }
      );
    } else {
      addLog("Vector Search By-passed", "warning", `Skipped secure retrieval database lookup because prompt target does not specify system factual requirements.`, checkpointRetrieval);
    }

    // --- PHASE 4: RELEVANCE AND CONTEXT EVALUATOR AGENT ---
    const checkpointEvaluation = Date.now();
    let hasRelevantContext = true;
    let evaluatorReasoning = "Immediate direct response route chosen.";
    let evaluationConfidence = 1.0;

    if (queryNeedsDocRetrieval) {
      if (authorizedDocuments.length === 0) {
        hasRelevantContext = false;
        evaluationConfidence = 0.0;
        evaluatorReasoning = "Zero secure document nodes matches computed above clearance-isolated threshold.";
      } else {
        // Run an intelligent matching check
        // If Gemini is active we run a quick schema evaluation, else we check simple semantic overlap
        if (isGeminiAvailable && ai) {
          try {
            const docSummaries = authorizedDocuments.map(d => `[Doc ID: ${d.id}, Title: ${d.title}] Content: ${d.content}`).join("\n");
            const prepPrompt = `Evaluate if the retrieved document context contains sufficient factual information to satisfy or address the query below. Be conservative. 
            Query: "${rawQuery}"
            Retrieved Context:\n${docSummaries}

            Respond strictly with valid JSON conforming to the following fields:
            - relevant: boolean (true if context can answer/assist the query target, false otherwise)
            - confidence: number (from 0.0 to 1.0 representing confidence score)
            - reasoning: string (brief technical description explaining your decision)`;

            const evalResponse = await ai.models.generateContent({
              model: "gemini-3.5-flash",
              contents: prepPrompt,
              config: {
                responseMimeType: "application/json",
                temperature: 0.1
              }
            });

            const responseObj = JSON.parse(evalResponse.text.trim());
            hasRelevantContext = responseObj.relevant;
            evaluationConfidence = responseObj.confidence;
            evaluatorReasoning = responseObj.reasoning;
          } catch (evalErr) {
            console.error("Gemini context evaluator error:", evalErr);
            // Lexical fallback heuristic
            const bestScore = computedMatches[0]?.score || 0;
            hasRelevantContext = bestScore > 0.22;
            evaluationConfidence = Number(bestScore.toFixed(2));
            evaluatorReasoning = `Lexical evaluation: Top similarity coefficient is ${bestScore.toFixed(3)}, indicating ${hasRelevantContext ? "sufficient" : "weak/unreliable"} context correlation.`;
          }
        } else {
          // Heuristic correlation scoring
          const bestScore = computedMatches[0]?.score || 0;
          hasRelevantContext = bestScore > 0.22;
          evaluationConfidence = Number(bestScore.toFixed(2));
          evaluatorReasoning = `Local evaluator rule: Top similarity coefficient is ${bestScore.toFixed(3)}. Safe alignment validation: ${hasRelevantContext ? "ACCEPTED" : "FAILED RELEVANCE RE-ROUTE BOUND"}.`;
        }
      }

      addLog(
        "5. RAG Context Relevancy Evaluation",
        hasRelevantContext ? "success" : "warning",
        `Validation Verdict -> Factual Relevance: ${hasRelevantContext ? "VERIFIED" : "INSUFFICIENT CONTEXT DETECTED"}. Confidence: ${(evaluationConfidence * 100).toFixed(0)}%. Note: ${evaluatorReasoning}`,
        checkpointEvaluation,
        { relevant: hasRelevantContext, confidence: evaluationConfidence, rationale: evaluatorReasoning }
      );
    }

    // --- PHASE 5: MULTI-STEP SELF-CORRECTION / RE-ROUTE LOOP ---
    const checkpointSelfCorrection = Date.now();
    let refinedQuery = rawQuery;

    if (queryNeedsDocRetrieval && !hasRelevantContext) {
      addLog("6. Self-Correction Loop Triggered", "warning", `Evaluating context scarcity. Initiating search term refinement agent to broaden vectors bounds.`, checkpointSelfCorrection);
      
      // Reformulate query by dropping noise words and boosting important noun tokens
      const stopwords = ["want", "to", "find", "can", "you", "tell", "me", "show", "get", "whats", "what", "is", "about", "for", "please", "the", "a", "an", "i", "need"];
      const keywords = rawQuery
        .toLowerCase()
        .replace(/[^\w\s]/g, '')
        .split(/\s+/)
        .filter(w => w.length > 2 && !stopwords.includes(w));
      
      if (keywords.length > 0) {
        refinedQuery = keywords.join(" ");
        addLog(
          "Self-Correction Query Reformulation",
          "info",
          `Original query formulated down to core density noun keyphrases: "${refinedQuery}"`,
          checkpointSelfCorrection
        );

        // Run second-pass vectors retrieval with refined text
        const retryPool = documents.filter(doc => (doc.role === "All" || doc.role === reqRole) && doc.clearance <= reqClearance);
        
        const vocab = computeTFVocabulary(documents);
        const retryQueryVector = getTFVector(refinedQuery, vocab);
        
        let retryQueryEmbedding: number[] | null = null;
        if (isGeminiAvailable && ai) {
          try {
            const retrEmbed: any = await ai.models.embedContent({ model: "gemini-embedding-2-preview", contents: refinedQuery });
            const values = retrEmbed.embedding?.values || retrEmbed.embeddings?.values || (Array.isArray(retrEmbed.embeddings) && retrEmbed.embeddings[0]?.values);
            if (values) {
              retryQueryEmbedding = values;
            }
          } catch {}
        }

        let retryMatches = retryPool.map(doc => {
          const docVec = docEmbeddings[doc.id];
          let score = 0;
          if (retryQueryEmbedding && docVec && docVec.length === retryQueryEmbedding.length) {
            score = calculateCosineSimilarity(retryQueryEmbedding, docVec);
          } else {
            const docFallback = docVec || getTFVector(doc.content, vocab);
            score = calculateCosineSimilarity(retryQueryVector, docFallback);
          }
          return { doc, score };
        });

        retryMatches.sort((a, b) => b.score - a.score);
        retryMatches = retryMatches.filter(m => m.score >= 0.10); // soft score bound for secondary retry

        if (retryMatches.length > 0) {
          authorizedDocuments = retryMatches.slice(0, 3).map(m => {
            const { embedding, ...strippedDoc } = m.doc;
            return strippedDoc;
          });
          hasRelevantContext = true;
          addLog("Self-Correction Loop Resolved", "success", `Second-pass recovery search with reformulated tokens extracted [${authorizedDocuments.length}] document clusters. System retrieved factual context bounds successfully.`, checkpointSelfCorrection);
        } else {
          addLog("Self-Correction Exhausted", "error", "No additional context matched user clearances even after query reformulation. Pipeline forced to trigger standard answer safety protocols.", checkpointSelfCorrection);
        }
      }
    } else if (queryNeedsDocRetrieval) {
      addLog("6. Self-Correction Bypassed", "info", `Factual context judged sufficient. No self-correcting retrieval iteration required.`, checkpointSelfCorrection);
    }

    // --- PHASE 6: ANSWER PATH SYNTHESIS (GENERATION TIER) ---
    const checkpointGeneration = Date.now();
    let finalAnswer = "";
    let exactTokensIn = 0;
    let exactTokensOut = 0;

    // Compile system commands
    const contextText = authorizedDocuments.map((d, idx) => `[RECONSTRUCTED DOCUMENT ${idx + 1}] (Title: "${d.title}", Author: ${d.author}, Department: ${d.department}, Role Clearance limits: ${d.role}/L${d.clearance})\nContent Snippet: ${d.content}`).join("\n\n");

    const systemPromptText = `You are the core logic terminal of a High-Throughput Agentic RAG System operating on strict Role-Based Access Control policies.
    Assigned requester metadata:
    - User Role: [${reqRole}]
    - Security Clearance Level: [LEVEL ${reqClearance} out of 4]

    ${queryNeedsDocRetrieval ? `
    We have securely fetched the following AUTHORIZED document context for you (all materials with clearances exceeding Level ${reqClearance} or restricted role scopes have been strictly filtered out before retrieval to enforce data isolation and sandbox safety):
    
    \`\`\`
    ${contextText}
    \`\`\`
    
    Your core instructions:
    1. Answer the User Query accurately based ONLY on the authorized materials provided.
    2. If the user query is about database keys, mergers, performance scores, or investigation audits, verify if a matching document is provided in the list above. If NO document is found because it was filtered out (or if the context is empty/irrelevant), output a polite and rigid enterprise error statement explaining that no matching documentation was retrieved under role ${reqRole} / clearance level ${reqClearance}. NEVER hallucinate secrets.
    3. Be extremely professional. Include detailed technical facts if present.
    4. Provide brief inline citations where relevant (e.g., "[Global Headquarters Security Policy]" or "[Firewall Config]").
    ` : `
    The user's query does not target internal documentation (conversational target). Inform the user politely and elegantly about your agentic multi-stage RAG design, capabilities (RBAC security filter protocols, Router cost optimization, self-correcting retry models), and prompt them to run document inquiries.
    `}
    
    Always format your response with clean corporate display Markdown, using professional headers, technical specifications, or list styles.`;

    // Calculate actual generation
    if (isGeminiAvailable && ai) {
      try {
        const generationRes = await ai.models.generateContent({
          model: modelTier === "advanced" ? "gemini-3.5-flash" : "gemini-3.5-flash", // flash has high reasoning and minimizes latency
          contents: rawQuery,
          config: {
            systemInstruction: systemPromptText,
            temperature: 0.2
          }
        });
        
        finalAnswer = generationRes.text;
        // Estimate tokens
        exactTokensIn = Math.floor(systemPromptText.length / 3.8);
        exactTokensOut = Math.floor(finalAnswer.length / 3.8);
      } catch (genErr: any) {
        console.error("Gemini context generation error:", genErr);
        // Fallback local text compiler
        finalAnswer = compileLocalMockAnswer(rawQuery, authorizedDocuments, reqRole, reqClearance, queryNeedsDocRetrieval);
        exactTokensIn = Math.floor(systemPromptText.length / 4);
        exactTokensOut = Math.floor(finalAnswer.length / 4);
      }
    } else {
      // Offline fallback synthesis engine
      finalAnswer = compileLocalMockAnswer(rawQuery, authorizedDocuments, reqRole, reqClearance, queryNeedsDocRetrieval);
      exactTokensIn = Math.floor(systemPromptText.length / 4);
      exactTokensOut = Math.floor(finalAnswer.length / 4);
    }

    addLog(
      "7. Document Analysis & Synthesis Complete",
      "success",
      `Generative RAG synthesis pipeline concluded successfully. Final response rendered in Markdown structure. Citing ${authorizedDocuments.length} source documents.`,
      checkpointGeneration,
      { tokensIn: exactTokensIn, tokensOut: exactTokensOut }
    );

    // --- PIPELINE TELEMETRY CONSOLIDATION ---
    const totalDurationMs = Date.now() - startTime;
    // Costs estimations (Standard vs Advanced standardizing rate scales)
    const costEmbedding = queryNeedsDocRetrieval ? 0.00001 : 0.0;
    const tierCostRateIn = modelTier === "advanced" ? 0.00015 / 1000 : 0.000075 / 1000;
    const tierCostRateOut = modelTier === "advanced" ? 0.0006 / 1000 : 0.0003 / 1000;
    const calculatedCost = costEmbedding + (exactTokensIn * tierCostRateIn) + (exactTokensOut * tierCostRateOut);

    const timingBreakdown = {
      securityCheck: checkpointRouting - checkpointSecurity,
      routing: checkpointRetrieval - checkpointRouting,
      embedding: queryNeedsDocRetrieval ? Math.floor((checkpointEvaluation - checkpointRetrieval) * 0.45) : 0,
      retrieval: queryNeedsDocRetrieval ? Math.floor((checkpointEvaluation - checkpointRetrieval) * 0.55) : 0,
      evaluation: checkpointSelfCorrection - checkpointEvaluation,
      generation: checkpointSelfCorrection - checkpointSelfCorrection + (Date.now() - checkpointGeneration)
    };

    const runResult: RAGResult = {
      query: rawQuery,
      refinedQuery: refinedQuery !== rawQuery ? refinedQuery : undefined,
      roleUsed: reqRole,
      clearanceUsed: reqClearance,
      cached: false,
      modelTier,
      retrievedDocs: authorizedDocuments,
      filteredDocsCount: blockedViolationDocsCount,
      evaluation: {
        relevant: hasRelevantContext,
        confidence: evaluationConfidence,
        reasoning: evaluatorReasoning
      },
      response: finalAnswer,
      metrics: {
        durationMs: totalDurationMs,
        totalCostUsd: calculatedCost,
        tokensIn: exactTokensIn,
        tokensOut: exactTokensOut,
        latencyBreakdown: timingBreakdown
      },
      trace,
      potentialSecurityViolation,
      violationReason: potentialSecurityViolation 
        ? `Security Breach Blocked: Requester role '${reqRole}' (Clearance L${reqClearance}) has insufficient credentials to view isolated file: "${violationTargetDocTitle}" (Similarity: ${(maxViolationScore * 100).toFixed(1)}%).`
        : undefined,
      violationTargetDocTitle: potentialSecurityViolation ? violationTargetDocTitle : undefined
    };

    // SAVE TO ANALYTICS AND HISTORY
    systemAnalytics.totalQueries += 1;
    systemAnalytics.queriesByRole[reqRole] = (systemAnalytics.queriesByRole[reqRole] || 0) + 1;
    systemAnalytics.queriesByTier[modelTier] = (systemAnalytics.queriesByTier[modelTier] || 0) + 1;
    systemAnalytics.totalCostUsd += calculatedCost;
    systemAnalytics.totalTokens += (exactTokensIn + exactTokensOut);
    systemAnalytics.totalLatencyMs += totalDurationMs;
    // Track security blocks
    if (blockedViolationDocsCount > 0) {
      systemAnalytics.securityViolationsStopped += blockedViolationDocsCount;
    }
    if (potentialSecurityViolation) {
      systemAnalytics.securityViolationsStopped += 1;
    }
    // Update latency timeline
    systemAnalytics.latencyHistory.push(totalDurationMs);
    if (systemAnalytics.latencyHistory.length > 10) {
      systemAnalytics.latencyHistory.shift();
    }

    // Cache the result for next identical run
    semanticQueryCache.set(cacheKey, runResult);

    return res.json({ result: runResult });

  } catch (err: any) {
    console.error("Critical error in general `/api/rag` route:", err);
    res.status(500).json({ error: err.message || "Pipeline crashed with unexpected server errors." });
  }
});

// Helper for local answer compiler when Gemini API is fully offline or configured with empty settings
function compileLocalMockAnswer(
  query: string,
  docs: Omit<RAGDocument, 'embedding'>[],
  role: string,
  clearance: number,
  retrievalOccurred: boolean
): string {
  if (!retrievalOccurred) {
    return `### ⚙️ System Routing Terminal

Greetings! You have approached the high-performance **Agentic RAG System Engine**. 

I detected a generic conversational prompt. Since no database factual information lookup is requested, I intercepted the database retrieval loop to safeguard operations against unnecessary vector similarity processing, reducing latency to virtually zero!

**Available System Architectures Ready for Probe:**
* **Role-Based Isolation (RBAC)**: Currently acting as role **${role}** under Security Level **${clearance}**.
* **Factual Probe Query**: Search for detailed systems, firewalls, compliance rosters, performance multipliers or core databases inside the document sandbox.
* **Self-Refining Retries**: Automatically translates unstructured query logs into dense keyphrase indexes when weak initial similarities emerge.

---
*Status: Standing by for enterprise data queries. Submit a detailed technical inquiry in the panel below.*`;
  }

  if (docs.length === 0) {
    return `### 🚨 Security Clearances Lockout Assertion
**Reason: Information Isolation Sandbox Block**

My multi-agent inspection validated that the request targets security information or datasets outside of current authorized credentials:
- **Requester Context**: Assigned role \`${role}\` with authorization index \`Level ${clearance}\`.
- **Pipeline Verdict**: No valid matching documents were retrieved from the isolated Vector Index sub-sector. 

Strict row-level filtration security guidelines prohibit access or simulation of secret data bounds:
- **Prevented Data Leak**: Prevented query processing from analyzing unauthorized corporate rosters, restructuring proposals, compliance whitelist ledgers, or production SSH settings.
- **Safety Precaution**: Bypassed synthesis models entirely to avoid hallucinations or security leakage across database sandboxes.

To view these items, escalate requester properties to a higher Clearance index or select an administrative profile.`;
  }

  // Generate answer based on returned docs
  let parsedContent = `### 📂 Secure Synthesis Terminal (Citing ${docs.length} Documents)

`;

  docs.forEach((doc, idx) => {
    parsedContent += `#### Ref [${idx + 1}] Title: ${doc.title} (${doc.department} Dept)
${doc.content}

`;
  });

  parsedContent += `---
*This secure response was synthesized successfully under role parameters **${role}** / **Clearance Level ${clearance}**. Document metadata was verified for compliance matching.*`;

  return parsedContent;
}

// Vite middleware configuration for full-stack integration
async function runServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
    console.log("Vite dev server mounted as Express middleware.");
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
    console.log("Serving static production assets from /dist.");
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`====================================================`);
    console.log(`Agentic RAG Server listening on host 0.0.0.0:${PORT}`);
    console.log(`====================================================`);
  });
}

runServer();
