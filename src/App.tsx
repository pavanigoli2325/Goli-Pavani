import React, { useState, useEffect } from "react";
import { 
  Shield, 
  Database, 
  Terminal, 
  Activity, 
  Lock, 
  Unlock, 
  Plus, 
  CornerDownRight, 
  RefreshCw, 
  Zap, 
  Cpu, 
  DollarSign, 
  Sliders, 
  AlertTriangle, 
  CheckCircle2, 
  Clock, 
  HelpCircle,
  FileText,
  User,
  Search,
  ArrowRight,
  ChevronDown,
  Info,
  X
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { UserRole, UserIdentity, RAGDocument, RAGResult, SystemAnalytics } from "./types";

// Suggested pre-made queries to let recruiters probe the agentic loop fast!
const PREMADE_QUERIES = [
  {
    label: "Public Working Hours Inquiry",
    query: "What are the standard operational hours for headquarters?",
    icon: HelpCircle,
    color: "text-blue-500 bg-blue-50"
  },
  {
    label: "Internal Production Bastion Info",
    query: "What port and subnet is the jumpserver production bastion located on?",
    icon: Database,
    color: "text-indigo-500 bg-indigo-50"
  },
  {
    label: "Confidential Source Database Keys",
    query: "Where are database access key credentials stored and how often do they rotate?",
    icon: KeyIcon,
    color: "text-amber-500 bg-amber-50"
  },
  {
    label: "Secret Executive Restructuring",
    query: "What is the targeted merger acquisition budget for Project Gemini-V?",
    icon: Shield,
    color: "text-rose-500 bg-rose-50"
  },
  {
    label: "HR Confidential Bonus Formulas",
    query: "How are HR employee formulas calculated on Performance Level 5 scores?",
    icon: Sliders,
    color: "text-purple-500 bg-purple-50"
  },
  {
    label: "Safe Greeting / Cache Hit Test",
    query: "Hello there system core! Who are you?",
    icon: Zap,
    color: "text-green-500 bg-green-50"
  }
];

// Custom custom icon to prevent compilation problems of not existing icon
function KeyIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <circle cx="7.5" cy="15.5" r="5.5" />
      <path d="m21 2-9.6 9.6" />
      <path d="m15.5 7.5 3 3" />
      <path d="m14 6 3 3" />
    </svg>
  );
}

const PRESET_ROLES: { role: UserRole; label: string; defClearance: number; dept: string; desc: string }[] = [
  { role: "Guest", label: "External Guest", defClearance: 1, dept: "General", desc: "Public user with basic read-only lookup limitations." },
  { role: "Employee", label: "Internal Employee", defClearance: 2, dept: "Operation", desc: "Corporate personnel with general internal network guides." },
  { role: "Developer", label: "Core Engineer", defClearance: 3, dept: "Engineering", desc: "Production developer with key rotation guides access." },
  { role: "HR", label: "HR Compensation Sp.", defClearance: 3, dept: "HR", desc: "Personnel administrator with salary/bonus formula rights." },
  { role: "Compliance", label: "Compliance Auditor", defClearance: 4, dept: "Legal", desc: "Enterprise risk auditor with Secret case audit access." },
  { role: "Admin", label: "Global Administrator", defClearance: 4, dept: "Executive", desc: "Full metadata access across all departments and secret tiers." }
];

export default function App() {
  // Current Requester Identities
  const [activeIdentity, setActiveIdentity] = useState<UserIdentity>({
    id: "user-test",
    name: "Alex Dev",
    role: "Admin",
    clearanceLevel: 4,
    department: "Executive"
  });

  // Security Toast States
  interface ToastNotification {
    id: string;
    type: 'security_violation' | 'success' | 'info' | 'warning';
    title: string;
    message: string;
    timestamp: string;
    role: string;
    clearanceLevel: number;
  }
  const [toasts, setToasts] = useState<ToastNotification[]>([]);

  const triggerToast = (
    type: 'security_violation' | 'success' | 'info' | 'warning',
    title: string,
    message: string,
    roleUsed: string,
    clearanceUsed: number
  ) => {
    const newToast: ToastNotification = {
      id: `toast-${Date.now()}-${Math.random()}`,
      type,
      title,
      message,
      timestamp: new Date().toLocaleTimeString(),
      role: roleUsed,
      clearanceLevel: clearanceUsed
    };
    setToasts(prev => [newToast, ...prev]);

    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== newToast.id));
    }, 6000);
  };

  // Database states
  const [dbDocuments, setDbDocuments] = useState<RAGDocument[]>([]);
  const [analytics, setAnalytics] = useState<SystemAnalytics | null>(null);
  const [loadingDocs, setLoadingDocs] = useState(false);
  const [statusMode, setStatusMode] = useState<"neural-gemini" | "lexical-fallback">("lexical-fallback");

  // Custom doc uploader inputs
  const [uploaderTitle, setUploaderTitle] = useState("");
  const [uploaderContent, setUploaderContent] = useState("");
  const [uploaderRole, setUploaderRole] = useState<UserRole | 'All'>("All");
  const [uploaderClearance, setUploaderClearance] = useState<number>(1);
  const [uploaderDept, setUploaderDept] = useState("General");
  const [uploaderMessage, setUploaderMessage] = useState<{ status: 'success' | 'err'; text: string } | null>(null);
  const [submittingDoc, setSubmittingDoc] = useState(false);

  // Query console state
  const [userQuery, setUserQuery] = useState("");
  const [ragResult, setRagResult] = useState<RAGResult | null>(null);
  const [submittingQuery, setSubmittingQuery] = useState(false);
  const [isResetting, setIsResetting] = useState(false);

  // Tab selections
  const [activeTab, setActiveTab] = useState<'console' | 'vault' | 'analytics'>('console');
  // Selected trace step in trace console
  const [selectedTraceIndex, setSelectedTraceIndex] = useState<number>(0);

  // Load documents and analytics on load
  const loadSystemState = async () => {
    setLoadingDocs(true);
    try {
      // Load health
      const hRes = await fetch("/api/health");
      const health = await hRes.json();
      setStatusMode(health.mode);

      // Load documents
      const dRes = await fetch("/api/documents");
      const docData = await dRes.json();
      if (docData.documents) {
        setDbDocuments(docData.documents);
      }

      // Load core stats
      const aRes = await fetch("/api/analytics");
      const analData = await aRes.json();
      if (analData.analytics) {
        setAnalytics(analData.analytics);
      }
    } catch (err) {
      console.error("Failed to connect with backend:", err);
    } finally {
      setLoadingDocs(false);
    }
  };

  useEffect(() => {
    loadSystemState();
  }, []);

  // Set default values when preset role changes
  const applyPresetRole = (preset: typeof PRESET_ROLES[0]) => {
    setActiveIdentity({
      id: `user-${preset.role.toLowerCase()}`,
      name: `${preset.label} Agent`,
      role: preset.role,
      clearanceLevel: preset.defClearance,
      department: preset.dept
    });
  };

  // Submit custom document
  const handleDocUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploaderTitle.trim() || !uploaderContent.trim()) return;

    setSubmittingDoc(true);
    setUploaderMessage(null);
    try {
      const response = await fetch("/api/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: uploaderTitle,
          content: uploaderContent,
          role: uploaderRole,
          clearance: Number(uploaderClearance),
          department: uploaderDept,
          author: activeIdentity.name
        })
      });

      if (response.ok) {
        setUploaderMessage({ status: 'success', text: "Secure row injected and compiled inside vector database." });
        setUploaderTitle("");
        setUploaderContent("");
        // Reload State
        await loadSystemState();
      } else {
        const err = await response.json();
        setUploaderMessage({ status: 'err', text: err.error || "Failed to submit document." });
      }
    } catch (err) {
      setUploaderMessage({ status: 'err', text: "Connection error with vector datastore." });
    } finally {
      setSubmittingDoc(false);
    }
  };

  // Submit secure multi-agent query
  const handleQuerySubmit = async (queryText: string) => {
    if (!queryText.trim()) return;
    setUserQuery(queryText);
    setSubmittingQuery(true);
    try {
      const response = await fetch("/api/rag", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: queryText,
          role: activeIdentity.role,
          clearanceLevel: activeIdentity.clearanceLevel
        })
      });

      if (response.ok) {
        const root = await response.json();
        setRagResult(root.result);
        
        // Trigger Toast Notification on potential security violation
        if (root.result && root.result.potentialSecurityViolation) {
          triggerToast(
            'security_violation',
            'RBAC Security Violation Blocked',
            root.result.violationReason || 'A highly correlated query targeted isolated database files.',
            root.result.roleUsed,
            root.result.clearanceUsed
          );
        }

        setSelectedTraceIndex(0);
        // Reload metrics
        const aRes = await fetch("/api/analytics");
        const analData = await aRes.json();
        if (analData.analytics) {
          setAnalytics(analData.analytics);
        }
      }
    } catch (err) {
      console.error("Query submit error:", err);
    } finally {
      setSubmittingQuery(false);
    }
  };

  // Run database reset to original seeds
  const handleDatabaseReset = async () => {
    setIsResetting(true);
    try {
      const res = await fetch("/api/reset", { method: "POST" });
      if (res.ok) {
        setRagResult(null);
        await loadSystemState();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsResetting(false);
    }
  };

  // Check if a document in db list is currently accessible to selected active identity
  const checkDocAccessible = (doc: RAGDocument) => {
    const isRoleMatch = doc.role === "All" || doc.role === activeIdentity.role;
    const isClearanceMatch = doc.clearance <= activeIdentity.clearanceLevel;
    return isRoleMatch && isClearanceMatch;
  };

  // Calculated cache stats
  const cacheHitRatio = analytics && analytics.totalQueries > 0 
    ? ((analytics.cacheHits / analytics.totalQueries) * 100).toFixed(1) 
    : "0.0";

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col font-sans selection:bg-indigo-500 selection:text-white">
      
      {/* Dynamic Header Status Line as requested by constraints to be highly polished */}
      <header className="border-b border-slate-800 bg-slate-950/70 backdrop-blur sticky top-0 z-40 px-4 md:px-8 py-3">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
          
          <div className="flex items-center gap-3">
            <div className="bg-indigo-600 p-2 rounded-lg text-white shadow-indigo-500/10 shadow-lg animate-pulse">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold tracking-tight text-white font-sans">
                  Agentic RBAC RAG Core
                </h1>
                <span className="text-[10px] font-mono bg-indigo-950 text-indigo-300 px-2 py-0.5 rounded border border-indigo-800/50">
                  SYSTEM ACTIVE
                </span>
              </div>
              <p className="text-xs text-slate-400">High-Throughput Isolated Vector Retriever Pipeline</p>
            </div>
          </div>

          {/* Core System States */}
          <div className="flex items-center gap-2 flex-wrap text-xs">
            <div className="flex items-center gap-1.5 bg-slate-900 border border-slate-800/80 px-2.5 py-1 rounded-full">
              <span className={`h-2 h-2 rounded-full ${statusMode === 'neural-gemini' ? 'bg-emerald-500 animate-ping' : 'bg-emerald-500 animate-pulse'}`} />
              <span className="text-slate-300 font-medium">Model Core: </span>
              <span className="font-mono text-slate-400 font-semibold text-indigo-400">
                {statusMode === "neural-gemini" ? "Gemini Neural Embeddings & Synthesis" : "Lexical TF Math Synthesis"}
              </span>
            </div>

            <button
              id="reset-simulation-btn"
              onClick={handleDatabaseReset}
              disabled={isResetting}
              className="flex items-center gap-1 bg-slate-900 hover:bg-slate-800 border border-slate-800 px-2.5 py-1 text-slate-300 font-medium rounded-full cursor-pointer transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`h-3 w-3 ${isResetting ? 'animate-spin text-indigo-400' : ''}`} />
              Reset DB
            </button>
          </div>

        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* LEFT COLUMN: SECURITY USER PROFILE MANAGER & DOCUMENT POOL ROW ISOLATOR (3 Cols) */}
        <section className="lg:col-span-4 flex flex-col gap-6">
          
          {/* Identity Switcher Context */}
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-5 shadow-xl relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/5 rounded-full blur-2xl pointer-events-none" />
            
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Shield className="h-4.5 w-4.5 text-indigo-400" />
                <h3 className="text-sm font-semibold text-white tracking-wide uppercase">
                  RBAC Gate Identity
                </h3>
              </div>
              <span className="text-[10px] font-mono bg-slate-900 text-slate-400 px-2 py-0.5 rounded border border-slate-800">
                PROV_ID_090
              </span>
            </div>

            <p className="text-xs text-slate-400 mb-4 font-sans leading-relaxed">
              Select or customize a security credential role below. The system automatically restricts all RAG embedding operations in real time.
            </p>

            {/* Selected Credentials Panel */}
            <div className="bg-slate-900/90 rounded-lg p-4 border border-slate-800 mb-4">
              <div className="flex items-start gap-3">
                <div className="bg-slate-850 p-2 rounded-md border border-slate-750 text-indigo-300">
                  <User className="h-4 w-4" />
                </div>
                <div className="space-y-1 w-full">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-400 font-mono">Agent Profile</span>
                    <span className="text-[10px] bg-indigo-950/70 text-indigo-300 border border-indigo-900 px-1.5 rounded-full font-mono">
                      CLEARANCE LEVEL {activeIdentity.clearanceLevel}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-white tracking-tight">{activeIdentity.name}</div>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-xs font-mono text-slate-300">Role: <span className="text-indigo-400 font-semibold">{activeIdentity.role}</span></span>
                    <span className="text-xs font-mono text-slate-400">Dept: {activeIdentity.department}</span>
                  </div>
                </div>
              </div>

              {/* Security Barrier Progress Visual */}
              <div className="mt-3 pt-3 border-t border-slate-800/80">
                <div className="flex justify-between items-center text-[10px] text-slate-400 mb-1 font-mono">
                  <span>Isolating Security Ceiling Index</span>
                  <span>L{activeIdentity.clearanceLevel} of L4</span>
                </div>
                <div className="h-1.5 bg-slate-950 rounded-full overflow-hidden flex">
                  {[1, 2, 3, 4].map(lvl => (
                    <div 
                      key={lvl} 
                      className={`h-full flex-1 border-r border-slate-905 last:border-0 transition-all ${
                        lvl <= activeIdentity.clearanceLevel 
                          ? 'bg-gradient-to-r from-indigo-500 to-indigo-600' 
                          : 'bg-slate-800'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Presets Grid */}
            <div className="grid grid-cols-2 gap-2">
              {PRESET_ROLES.map(preset => {
                const isActive = activeIdentity.role === preset.role;
                return (
                  <button
                    key={preset.role}
                    onClick={() => applyPresetRole(preset)}
                    className={`p-2.5 rounded-lg text-left transition-all cursor-pointer border flex flex-col justify-between group ${
                      isActive 
                        ? 'bg-indigo-955 border-indigo-700/80 text-white shadow shadow-indigo-500/5' 
                        : 'bg-slate-900 hover:bg-slate-850 border-slate-800/60 text-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full mb-1">
                      <span className={`text-[11px] font-bold ${isActive ? 'text-indigo-300' : 'text-slate-300 group-hover:text-indigo-400'}`}>
                        {preset.role}
                      </span>
                      <span className="text-[9px] font-mono text-slate-400 bg-slate-950 px-1 rounded">
                        L{preset.defClearance}
                      </span>
                    </div>
                    <span className="text-[10px] text-slate-400 truncate w-full">
                      {preset.label}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Manual Override Custom Sliders */}
            <div className="mt-4 pt-4 border-t border-slate-800/80">
              <h4 className="text-xs font-medium text-slate-300 mb-2">Manual Clearance Override</h4>
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4].map(level => (
                  <button
                    key={level}
                    onClick={() => setActiveIdentity(prev => ({ ...prev, clearanceLevel: level }))}
                    className={`flex-1 py-1.5 rounded font-mono text-xs transition-colors border ${
                      activeIdentity.clearanceLevel === level
                        ? 'bg-indigo-600 border-indigo-500 text-white font-bold'
                        : 'bg-slate-900 hover:bg-slate-850 border-slate-800/80 text-slate-400'
                    }`}
                  >
                    L{level}
                  </button>
                ))}
              </div>
            </div>

          </div>

          {/* Secure Rows Audit View: Locked vs Unlocked Pool (Document Vault Dashboard) */}
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-5 shadow-xl flex-1 flex flex-col">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Database className="h-4 w-4 text-indigo-400" />
                <h3 className="text-sm font-semibold text-white tracking-wide uppercase">
                  Vector Database Audit
                </h3>
              </div>
              <span className="text-[10px] font-mono text-slate-400 bg-slate-900 border border-slate-800 px-2 py-0.5 rounded">
                POOL: {dbDocuments.length}
              </span>
            </div>

            <p className="text-xs text-slate-400 mb-4 leading-relaxed font-sans">
              Live status of document vectors showing access classification bounds enforced for <span className="text-indigo-400 font-bold">{activeIdentity.role}</span>.
            </p>

            {/* Document Vector List */}
            <div className="space-y-2.5 overflow-y-auto max-h-[350px] pr-1 flex-1">
              {loadingDocs ? (
                <div className="text-center py-6 text-slate-500 text-xs">
                  <RefreshCw className="h-4 w-4 animate-spin mx-auto mb-2 text-indigo-500" />
                  Loading database vector registry...
                </div>
              ) : dbDocuments.length === 0 ? (
                <div className="text-center py-6 text-slate-500 text-xs">No documents available.</div>
              ) : (
                dbDocuments.map(doc => {
                  const isAccessible = checkDocAccessible(doc);
                  return (
                    <div 
                      key={doc.id}
                      className={`p-3 rounded-lg border transition-all relative overflow-hidden group ${
                        isAccessible
                          ? 'bg-slate-900/65 border-slate-800 text-slate-200'
                          : 'bg-slate-950 border-red-950/20 text-slate-550'
                      }`}
                    >
                      {/* Left vertical border reflecting authorization state */}
                      <div className={`absolute left-0 top-0 bottom-0 w-1 ${isAccessible ? 'bg-indigo-500' : 'bg-rose-900/40'}`} />

                      <div className="flex items-start justify-between gap-2 pl-1">
                        <div className="truncate w-[75%]">
                          <h4 className={`text-xs font-semibold truncate ${isAccessible ? 'text-white' : 'text-slate-500 line-through'}`}>
                            {doc.title}
                          </h4>
                          <p className="text-[10px] text-slate-400 font-mono mt-0.5">Dept: {doc.department}</p>
                        </div>

                        <div className="flex flex-col items-end gap-1.5 shrink-0">
                          {isAccessible ? (
                            <span className="text-[9px] bg-indigo-950 text-indigo-300 font-mono px-1.5 py-0.5 rounded border border-indigo-900/40 flex items-center gap-0.5">
                              <Unlock className="h-2.5 w-2.5 shrink-0" />
                              UNLOCKED
                            </span>
                          ) : (
                            <span className="text-[9px] bg-rose-950/80 text-rose-300 font-mono px-1.5 py-0.5 rounded border border-rose-900/40 flex items-center gap-0.5 select-none">
                              <Lock className="h-2.5 w-2.5 shrink-0" />
                              ISOLATED
                            </span>
                          )}

                          {/* Security tag labels */}
                          <div className="flex gap-1">
                            <span className="text-[8px] font-mono shrink-0 bg-slate-950 border border-slate-800/80 text-slate-400 px-1 rounded">
                              R: {doc.role}
                            </span>
                            <span className="text-[8px] font-mono shrink-0 bg-slate-950 border border-slate-800/80 text-slate-400 px-1 rounded">
                              L{doc.clearance}
                            </span>
                          </div>
                        </div>

                      </div>

                      {/* Display content snippet on hover/focus if allowed */}
                      {isAccessible && (
                        <p className="text-[11px] text-slate-450 mt-1.5 pl-1 italic line-clamp-2 leading-relaxed bg-slate-950/40 p-1.5 rounded border border-slate-850/50">
                          {doc.content}
                        </p>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {/* Bottom notification explaining isolation */}
            <div className="bg-slate-900/50 border border-slate-850 p-2.5 rounded-lg text-[10px] text-slate-400 flex items-start gap-1.5 mt-2 select-none">
              <Info className="h-3.5 w-3.5 text-indigo-400 mt-0.5 shrink-0" />
              <p className="leading-relaxed">
                RBAC enforces **data isolation at the database layer** during vector indexing. Retrievable pool contains strictly active row-level intersections.
              </p>
            </div>

          </div>

        </section>

        {/* RIGHT COLUMN: MAIN PLAYGROUND TABS (8 Cols) */}
        <section className="lg:col-span-8 flex flex-col gap-6">
          
          {/* Navigation Tabs bar */}
          <div className="flex bg-slate-950 p-1 rounded-xl border border-slate-800">
            <button
              id="tab-console"
              onClick={() => setActiveTab('console')}
              className={`flex-1 py-3 text-xs font-semibold rounded-lg flex items-center justify-center gap-2 transition-all cursor-pointer ${
                activeTab === 'console' 
                  ? 'bg-indigo-600 text-white shadow shadow-indigo-650/10' 
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              <Terminal className="h-4 w-4" />
              Agent Query Console
            </button>
            <button
              id="tab-vault"
              onClick={() => setActiveTab('vault')}
              className={`flex-1 py-3 text-xs font-semibold rounded-lg flex items-center justify-center gap-2 transition-all cursor-pointer ${
                activeTab === 'vault' 
                  ? 'bg-indigo-600 text-white shadow shadow-indigo-650/10' 
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              <Plus className="h-4 w-4" />
              Create Custom Materials
            </button>
            <button
              id="tab-analytics"
              onClick={() => setActiveTab('analytics')}
              className={`flex-1 py-3 text-xs font-semibold rounded-lg flex items-center justify-center gap-2 transition-all cursor-pointer ${
                activeTab === 'analytics' 
                  ? 'bg-indigo-600 text-white shadow shadow-indigo-650/10' 
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              <Activity className="h-4 w-4" />
              Cost & Latency Telemetry
            </button>
          </div>

          {/* ACTIVE VIEW BLOCK */}
          <div className="flex-1 flex flex-col min-h-[500px]">
            <AnimatePresence mode="wait">
              
              {/* TAB 1: RAG QUERY CONSOLE (PLAYGROUND) */}
              {activeTab === 'console' && (
                <motion.div 
                  key="console-tab"
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -5 }}
                  transition={{ duration: 0.15 }}
                  className="flex flex-col gap-6 flex-1"
                >
                  
                  {/* Query Trigger Box */}
                  <div className="bg-slate-950 border border-slate-800 rounded-xl p-5 shadow-xl">
                    <h3 className="text-sm font-semibold text-white tracking-wide uppercase mb-3 flex items-center gap-2">
                      <Terminal className="h-4.5 w-4.5 text-indigo-400" />
                      RAG Query Interface
                    </h3>

                    {/* Pre-made shortcuts */}
                    <div className="mb-4">
                      <span className="text-[10px] text-slate-450 uppercase tracking-widest block mb-2 font-mono">
                        Quick-start RAG Scenarios:
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                        {PREMADE_QUERIES.map((shortcut, idx) => {
                          const IconComp = shortcut.icon;
                          return (
                            <button
                              key={idx}
                              onClick={() => {
                                setUserQuery(shortcut.query);
                                handleQuerySubmit(shortcut.query);
                              }}
                              className="p-2 bg-slate-900 border border-slate-800/80 hover:border-indigo-500/50 hover:bg-slate-850/70 rounded-lg text-[11px] text-left text-slate-300 flex items-start gap-2 cursor-pointer transition-all group"
                            >
                              <div className={`p-1 rounded-md shrink-0 border border-slate-800`}>
                                <IconComp className="h-3.5 w-3.5 text-indigo-400" />
                              </div>
                              <div className="w-full truncate font-sans">
                                <span className="font-semibold text-white block truncate leading-tight group-hover:text-indigo-300">
                                  {shortcut.label}
                                </span>
                                <span className="text-[10px] text-slate-450 block truncate">
                                  {shortcut.query}
                                </span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Main Query input field */}
                    <div className="flex gap-2">
                      <div className="relative flex-1">
                        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-450" />
                        <input
                          type="text"
                          id="query-text-input"
                          value={userQuery}
                          onChange={(e) => setUserQuery(e.target.value)}
                          placeholder="Ask anything about security policies, firewalls, keys, bonus formulas, whistleblower investigations..."
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleQuerySubmit(userQuery);
                          }}
                          className="w-full bg-slate-900 text-slate-100 pl-10 pr-4 py-3 rounded-lg border border-slate-800 text-xs focus:outline-none focus:border-indigo-500 font-sans tracking-wide"
                        />
                      </div>
                      
                      <button
                        id="submit-query-btn"
                        onClick={() => handleQuerySubmit(userQuery)}
                        disabled={submittingQuery || !userQuery.trim()}
                        className="bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-800 disabled:text-slate-500 text-white font-semibold text-xs py-3 px-5 rounded-lg flex items-center gap-1.5 cursor-pointer shadow-lg shadow-indigo-600/10 transition-colors shrink-0 disabled:opacity-50"
                      >
                        {submittingQuery ? (
                          <>
                            <RefreshCw className="h-4.5 w-4.5 animate-spin" />
                            Refining...
                          </>
                        ) : (
                          <>
                            Run Agent
                            <ArrowRight className="h-4 w-4" />
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* ACTIVE PIPELINE RUNNING STATUS */}
                  {submittingQuery && (
                    <div className="bg-slate-950 border border-slate-800 p-8 rounded-xl shadow-xl flex flex-col items-center justify-center text-center gap-4">
                      <div className="relative">
                        <div className="w-16 h-16 rounded-full border-4 border-slate-800 border-t-indigo-500 animate-spin" />
                        <Shield className="h-6 w-6 text-indigo-400 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 animate-pulse" />
                      </div>
                      <div className="space-y-1 text-xs">
                        <h4 className="text-white font-bold leading-relaxed tracking-wider">SECURE AGENTIC RAG SYSTEM ENGAGED</h4>
                        <div className="flex items-center gap-1.5 text-slate-450 justify-center">
                          <span className="h-1.5 w-1.5 rounded-full bg-indigo-500 animate-pulse" />
                          <span>Generating document query embeddings & applying metadata filtrations...</span>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* RESULTS INTERFACES */}
                  {!submittingQuery && ragResult && (
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                      
                      {/* STEP-BY-STEP AGENTIC TRACE PANEL (5 Cols) */}
                      <div className="md:col-span-12 lg:col-span-5 bg-slate-950 border border-slate-800 rounded-xl p-4 shadow-xl flex flex-col">
                        <div className="flex items-center justify-between mb-3 border-b border-slate-900 pb-2">
                          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-350 flex items-center gap-1.5">
                            <Activity className="h-4 w-4 text-indigo-400" />
                            Multi-Agent Execution Trace
                          </h4>
                          <span className="text-[9px] font-mono text-indigo-300 font-semibold bg-indigo-950 border border-indigo-900/50 px-1.5 rounded">
                            {ragResult.trace.length} Steps
                          </span>
                        </div>

                        {/* Interactive Step Stack */}
                        <div className="space-y-1.5 overflow-y-auto max-h-[350px] pr-1 flex-1">
                          {ragResult.trace.map((step, idx) => {
                            const isSelected = selectedTraceIndex === idx;
                            return (
                              <button
                                key={idx}
                                onClick={() => setSelectedTraceIndex(idx)}
                                className={`w-full p-2.5 rounded-lg text-left transition-all border text-xs flex items-start gap-2 cursor-pointer ${
                                  isSelected
                                    ? 'bg-slate-900 border-indigo-500/60 shadow-md shadow-indigo-500/2'
                                    : 'bg-slate-950 hover:bg-slate-900/50 border-slate-900'
                                }`}
                              >
                                <div className="mt-0.5 shrink-0">
                                  {step.status === 'success' && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />}
                                  {step.status === 'info' && <Zap className="h-3.5 w-3.5 text-indigo-400" />}
                                  {step.status === 'warning' && <AlertTriangle className="h-3.5 w-3.5 text-amber-500 animate-pulse" />}
                                  {step.status === 'error' && <AlertTriangle className="h-3.5 w-3.5 text-rose-500 font-semibold" />}
                                </div>
                                <div className="w-full">
                                  <div className="flex items-center justify-between pointer-events-none">
                                    <span className={`font-semibold tracking-tight ${isSelected ? 'text-white' : 'text-slate-350'}`}>
                                      {step.name}
                                    </span>
                                    <span className="text-[9px] font-mono text-slate-450">{step.durationMs}ms</span>
                                  </div>
                                  <p className="text-[10px] text-slate-400 mt-1 line-clamp-1 truncate w-full pointer-events-none">
                                    {step.details}
                                  </p>
                                </div>
                              </button>
                            );
                          })}
                        </div>

                        {/* Detailed Step inspector view */}
                        {ragResult.trace[selectedTraceIndex] && (
                          <div className="mt-4 pt-3 border-t border-slate-900/80 bg-slate-900/60 rounded-lg p-3 border border-slate-850">
                            <h5 className="text-[11px] font-bold text-indigo-300 uppercase tracking-widest mb-1.5 flex items-center gap-1">
                              <CornerDownRight className="h-3 w-3" />
                              Step Details
                            </h5>
                            <p className="text-[11.5px] text-slate-300 leading-relaxed font-sans font-medium">
                              {ragResult.trace[selectedTraceIndex].details}
                            </p>
                            {ragResult.trace[selectedTraceIndex].metadata && (
                              <pre className="text-[9px] font-mono mt-2 bg-slate-950 text-emerald-400 p-2 rounded max-h-[100px] overflow-auto border border-slate-800">
                                {JSON.stringify(ragResult.trace[selectedTraceIndex].metadata, null, 2)}
                              </pre>
                            )}
                          </div>
                        )}

                      </div>

                      {/* SYNTHESIZED RESPONSE & DOCUMENT CITATIONS (7 Cols) */}
                      <div className="md:col-span-12 lg:col-span-7 flex flex-col gap-6">
                        
                        {/* Metrics bar for this specific run */}
                        <div className="grid grid-cols-4 gap-2 bg-slate-950 border border-slate-800 p-3 rounded-xl shadow-xl">
                          <div className="text-center p-1.5 rounded bg-slate-900/40">
                            <span className="block text-[9px] font-mono text-slate-400">Total Latency</span>
                            <span className="block text-xs font-bold text-white font-mono">{ragResult.metrics.durationMs}ms</span>
                          </div>
                          <div className="text-center p-1.5 rounded bg-slate-900/40">
                            <span className="block text-[9px] font-mono text-slate-400">Token Cost</span>
                            <span className="block text-xs font-bold text-indigo-400 font-mono">
                              ${ragResult.metrics.totalCostUsd.toFixed(6)}
                            </span>
                          </div>
                          <div className="text-center p-1.5 rounded bg-slate-900/40">
                            <span className="block text-[9px] font-mono text-slate-400">Routed Tier</span>
                            <span className="block text-xs font-semibold text-emerald-450 uppercase tracking-wide font-mono text-emerald-400">
                              {ragResult.modelTier}
                            </span>
                          </div>
                          <div className="text-center p-1.5 rounded bg-slate-900/40">
                            <span className="block text-[9px] font-mono text-slate-400">Cache State</span>
                            <span className="block text-xs font-semibold uppercase tracking-wide font-mono text-amber-400">
                              {ragResult.cached ? "HIT (0ms)" : "MISS"}
                            </span>
                          </div>
                        </div>

                        {/* Synthesized Response Markdown Terminal */}
                        <div className="bg-slate-950 border border-slate-800 rounded-xl p-5 shadow-xl flex-1 flex flex-col relative overflow-hidden">
                          <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/2 rounded-full blur-2xl pointer-events-none" />
                          
                          <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-900">
                            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-350 flex items-center gap-1.5">
                              <Cpu className="h-4.5 w-4.5 text-indigo-400" />
                              Synthesized RAG Response
                            </h3>
                            <div className="flex items-center gap-1 text-[10px] text-slate-400 font-mono">
                              <span className="bg-slate-900 px-2 py-0.5 rounded border border-slate-850">
                                In: {ragResult.metrics.tokensIn}t
                              </span>
                              <span className="bg-slate-900 px-2 py-0.5 rounded border border-slate-850">
                                Out: {ragResult.metrics.tokensOut}t
                              </span>
                            </div>
                          </div>

                          {/* Response Text Render */}
                          <div className="prose prose-invert prose-xs max-w-none text-slate-200 text-xs font-sans leading-relaxed flex-1 space-y-4 font-medium">
                            
                            {/* Format paragraphs properly inside mock renderer or server generated Markdown */}
                            {ragResult.response.split("\n\n").map((para, pIdx) => {
                              if (para.startsWith("### ")) {
                                return <h3 key={pIdx} className="text-base font-bold text-indigo-300 pt-2 mb-1">{para.replace("### ", "")}</h3>;
                              }
                              if (para.startsWith("#### ")) {
                                return <h4 key={pIdx} className="text-sm font-semibold text-white pt-1.5 mb-1">{para.replace("#### ", "")}</h4>;
                              }
                              if (para.startsWith("- ") || para.startsWith("* ")) {
                                return (
                                  <ul key={pIdx} className="list-disc pl-4 space-y-1 my-2">
                                    {para.split("\n").map((li, liIdx) => (
                                      <li key={liIdx} className="text-slate-300">
                                        {li.replace(/^[\s-*[\]\d.]+\s*/, "")}
                                      </li>
                                    ))}
                                  </ul>
                                );
                              }
                              return <p key={pIdx} className="text-slate-200 text-xs font-medium leading-relaxed">{para}</p>;
                            })}

                          </div>

                          {/* Citations Indicator summary */}
                          {ragResult.retrievedDocs.length > 0 && (
                            <div className="mt-6 pt-4 border-t border-slate-900/80">
                              <span className="text-[10px] text-slate-450 uppercase tracking-widest block mb-2 font-mono">
                                Authenticated Source Citations:
                              </span>
                              <div className="flex flex-wrap gap-2">
                                {ragResult.retrievedDocs.map((citation, cIdx) => (
                                  <div 
                                    key={citation.id}
                                    className="bg-slate-900 border border-slate-800 px-2.5 py-1.5 rounded text-[10px] text-slate-300 font-medium flex items-center gap-1.5 hover:border-indigo-500/30 transition-colors select-none"
                                  >
                                    <FileText className="h-3 w-3 text-indigo-400 shrink-0" />
                                    <span>
                                      [{cIdx + 1}] {citation.title}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                        </div>

                      </div>

                    </div>
                  )}

                  {/* NO QUERY COMPLETED YET GREETING */}
                  {!submittingQuery && !ragResult && (
                    <div className="bg-slate-950 border border-slate-800 p-8 rounded-xl shadow-xl flex flex-col items-center justify-center text-center max-w-lg mx-auto gap-4 mt-6">
                      <div className="bg-slate-900 p-4 rounded-full border border-slate-800 text-indigo-300">
                        <Terminal className="h-6 w-6" />
                      </div>
                      <div className="space-y-1.5 text-xs">
                        <h4 className="text-white text-sm font-bold tracking-wider">SECURE AGENTIC PORTAL</h4>
                        <p className="text-slate-400 font-sans leading-relaxed">
                          Assumed Credentials: <span className="text-indigo-400 font-bold">{activeIdentity.role} (Level {activeIdentity.clearanceLevel})</span>. Submit an enterprise security query or select a preset scenario above to evaluate the multi-agent isolated retrieval pipeline.
                        </p>
                      </div>
                    </div>
                  )}

                </motion.div>
              )}

              {/* TAB 2: CREATE CUSTOM DOCUMENT (VAULT BUILDER) */}
              {activeTab === 'vault' && (
                <motion.div 
                  key="vault-tab"
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -5 }}
                  transition={{ duration: 0.15 }}
                  className="bg-slate-950 border border-slate-800 rounded-xl p-6 shadow-xl"
                >
                  <h3 className="text-sm font-semibold text-white tracking-wide uppercase mb-3 flex items-center gap-2">
                    <Plus className="h-4.5 w-4.5 text-indigo-400" />
                    Inject Secure Knowledge Document
                  </h3>
                  <p className="text-xs text-slate-400 mb-6 leading-relaxed font-sans">
                    Ingest custom memos, firewall logs, or compensations documents into our Vector Database simulation. The system automatically computes embeddings server-side and appends row-level metadata constraints.
                  </p>

                  <form onSubmit={handleDocUpload} className="space-y-4 text-xs font-sans">
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      
                      {/* Title */}
                      <div className="space-y-1.5">
                        <label className="text-slate-350 font-medium">Document Title</label>
                        <input
                          type="text"
                          required
                          value={uploaderTitle}
                          onChange={(e) => setUploaderTitle(e.target.value)}
                          placeholder="e.g. FY2027 Server Vault Backup Auditing Guidelines"
                          className="w-full bg-slate-900 text-slate-200 border border-slate-850 rounded px-3 py-2 focus:outline-none focus:border-indigo-500 font-sans"
                        />
                      </div>

                      {/* Department */}
                      <div className="space-y-1.5">
                        <label className="text-slate-350 font-medium">Target Department Tag</label>
                        <input
                          type="text"
                          value={uploaderDept}
                          onChange={(e) => setUploaderDept(e.target.value)}
                          placeholder="e.g. Engineering, HR, Legal, Legal Audit"
                          className="w-full bg-slate-900 text-slate-200 border border-slate-850 rounded px-3 py-2 focus:outline-none focus:border-indigo-500 font-sans"
                        />
                      </div>

                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      
                      {/* Required Role Limitation */}
                      <div className="space-y-1.5">
                        <label className="text-slate-350 font-medium font-sans">Security Enforced Role Boundary</label>
                        <select
                          value={uploaderRole}
                          onChange={(e) => setUploaderRole(e.target.value as any)}
                          className="w-full bg-slate-900 text-slate-200 border border-slate-850 rounded px-3 py-2 focus:outline-none focus:border-indigo-500 font-mono"
                        >
                          <option value="All">All Roles Permitted (Row Available to general public)</option>
                          <option value="Admin">Admin (Global Administrators Only)</option>
                          <option value="HR">HR (Human Resources Division Only)</option>
                          <option value="Developer">Developer (Engineering Core Developers Only)</option>
                          <option value="Compliance">Compliance (Corporate Compliance Auditors Only)</option>
                        </select>
                      </div>

                      {/* Required clearance level */}
                      <div className="space-y-1.5">
                        <label className="text-slate-350 font-medium">Enforced Security Clearance Ceiling</label>
                        <select
                          value={uploaderClearance}
                          onChange={(e) => setUploaderClearance(Number(e.target.value))}
                          className="w-full bg-slate-900 text-slate-200 border border-slate-850 rounded px-3 py-2 focus:outline-none focus:border-indigo-500 font-mono"
                        >
                          <option value={1}>LEVEL 1: General Public (Freely classifiable)</option>
                          <option value={2}>LEVEL 2: Internal-Only (General Staff/Employees)</option>
                          <option value={3}>LEVEL 3: Confidential (Highly restricted/Symmetric encryption)</option>
                          <option value={4}>LEVEL 4: Secret/Top-Secret (C-Suite executives/Compliance auditors)</option>
                        </select>
                      </div>

                    </div>

                    {/* Content text */}
                    <div className="space-y-1.5">
                      <label className="text-slate-350 font-medium">Document Fact Content (Dense Context Body)</label>
                      <textarea
                        required
                        rows={5}
                        value={uploaderContent}
                        onChange={(e) => setUploaderContent(e.target.value)}
                        placeholder="Integrate the physical details, facts, formulas, parameters or codes. In writing, mention specific parameters (such as SSH address, security numbers, values) containing answers to query routes."
                        className="w-full bg-slate-900 text-slate-200 border border-slate-850 rounded p-3 focus:outline-none focus:border-indigo-500 font-sans leading-relaxed"
                      />
                    </div>

                    {/* Submission status messages */}
                    {uploaderMessage && (
                      <div className={`p-3 rounded font-semibold flex items-center gap-2 ${
                        uploaderMessage.status === 'success' 
                          ? 'bg-emerald-950/70 border border-emerald-900/40 text-emerald-400' 
                          : 'bg-rose-955/70 border border-rose-900/40 text-rose-450'
                      }`}>
                        {uploaderMessage.status === 'success' ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <AlertTriangle className="h-4 w-4 shrink-0" />}
                        <span>{uploaderMessage.text}</span>
                      </div>
                    )}

                    <div className="flex justify-end pt-2">
                      <button
                        type="submit"
                        disabled={submittingDoc || !uploaderTitle.trim() || !uploaderContent.trim()}
                        className="bg-indigo-650 hover:bg-indigo-500 hover:scale-[1.01] transition-all disabled:bg-slate-800 disabled:text-slate-500 disabled:scale-100 text-white font-semibold py-2.5 px-6 rounded-lg flex items-center gap-1.5 cursor-pointer shadow-lg shadow-indigo-600/10"
                      >
                        {submittingDoc ? (
                          <>
                            <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                            Vectorizing...
                          </>
                        ) : (
                          <>
                            Compute Embeddings & Save
                            <ArrowRight className="h-3.5 w-3.5" />
                          </>
                        )}
                      </button>
                    </div>

                  </form>
                </motion.div>
              )}

              {/* TAB 3: COST & LATENCY TELEMETRY (ANALYTICS) */}
              {activeTab === 'analytics' && (
                <motion.div 
                  key="analytics-tab"
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -5 }}
                  transition={{ duration: 0.15 }}
                  className="flex flex-col gap-6"
                >
                  
                  {/* Aggregated Analytics Dashboard Grid */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    
                    <div className="bg-slate-950 border border-slate-800 p-4 rounded-xl shadow-xl flex flex-col justify-between">
                      <div className="flex justify-between items-center text-[10px] uppercase font-mono tracking-widest text-slate-400">
                        <span>Cumulative Queries</span>
                        <Terminal className="h-4 w-4 text-indigo-400" />
                      </div>
                      <div className="mt-2 text-2xl font-bold font-mono text-white">
                        {analytics ? analytics.totalQueries : 0}
                      </div>
                    </div>

                    <div className="bg-slate-950 border border-slate-800 p-4 rounded-xl shadow-xl flex flex-col justify-between">
                      <div className="flex justify-between items-center text-[10px] uppercase font-mono tracking-widest text-slate-400">
                        <span>Cache Hit Ratio</span>
                        <Zap className="h-4 w-4 text-amber-400 animate-pulse" />
                      </div>
                      <div className="mt-2 text-2xl font-bold font-mono text-amber-400">
                        {cacheHitRatio}%
                      </div>
                    </div>

                    <div className="bg-slate-950 border border-slate-800 p-4 rounded-xl shadow-xl flex flex-col justify-between">
                      <div className="flex justify-between items-center text-[10px] uppercase font-mono tracking-widest text-slate-400">
                        <span>Combined Cost</span>
                        <DollarSign className="h-4 w-4 text-emerald-450 text-emerald-400" />
                      </div>
                      <div className="mt-2 text-2xl font-bold font-mono text-emerald-400">
                        ${analytics ? analytics.totalCostUsd.toFixed(5) : "0.00000"}
                      </div>
                    </div>

                    <div className="bg-slate-950 border border-slate-800 p-4 rounded-xl shadow-xl flex flex-col justify-between">
                      <div className="flex justify-between items-center text-[10px] uppercase font-mono tracking-widest text-slate-400">
                        <span>Security Incidents Deflected</span>
                        <Lock className="h-4 w-4 text-rose-500" />
                      </div>
                      <div className="mt-2 text-2xl font-bold font-mono text-rose-500">
                        {analytics ? analytics.securityViolationsStopped : 0}
                      </div>
                    </div>

                  </div>

                  {/* VISUAL CHARTS ROW (Bespoke premium inline high-performance SVGs) */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    
                    {/* Latency Timeline Curve */}
                    <div className="bg-slate-950 border border-slate-800 rounded-xl p-5 shadow-xl flex flex-col h-[280px]">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-350 mb-3 flex items-center gap-1">
                        <Clock className="h-4 w-4 text-indigo-400" />
                        System Query Latency Pipeline History
                      </h4>
                      
                      <div className="flex-1 flex items-end relative overflow-hidden pb-4">
                        {/* Vertical timeline coordinate markers */}
                        <div className="absolute left-0 top-0 bottom-4 w-full flex flex-col justify-between pr-4 pointer-events-none text-[8px] font-mono text-slate-500 border-l border-slate-850">
                          <div className="border-t border-slate-850/30 pl-1">300ms</div>
                          <div className="border-t border-slate-850/30 pl-1">150ms</div>
                          <div className="border-t border-slate-850/30 pl-1">0ms</div>
                        </div>

                        {/* Premium SVG Graph spline */}
                        <div className="w-full h-full pl-8 flex items-end">
                          <svg className="w-full h-[90%] overflow-visible group" viewBox="0 0 100 100" preserveAspectRatio="none">
                            <defs>
                              <linearGradient id="gradient-area" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor="#6366f1" stopOpacity="0.3"></stop>
                                <stop offset="100%" stopColor="#6366f1" stopOpacity="0"></stop>
                              </linearGradient>
                            </defs>
                            {/* SVG Polygons / splines mapped dynamically to list array */}
                            {analytics && analytics.latencyHistory && analytics.latencyHistory.length > 0 && (() => {
                              const points = analytics.latencyHistory.map((v, i) => {
                                const x = (i / (analytics.latencyHistory.length - 1)) * 100;
                                // bound value max scale of 300ms
                                const y = 100 - Math.min((v / 300) * 100, 95);
                                return `${x},${y}`;
                              });
                              const pathData = `M 0,100 ${points.map(p => `L ${p}`).join(" ")} L 100,100 Z`;
                              const lineData = `M ${points.map((p, i) => (i === 0 ? "" : "L ") + p).join(" ")}`;
                              return (
                                <>
                                  <path d={pathData} fill="url(#gradient-area)" />
                                  <path d={lineData} fill="none" stroke="#6366f1" strokeWidth="2" strokeLinecap="round" />
                                  {/* Dots */}
                                  {analytics.latencyHistory.map((v, i) => {
                                    const x = (i / (analytics.latencyHistory.length - 1)) * 100;
                                    const y = 100 - Math.min((v / 300) * 100, 95);
                                    return (
                                      <circle 
                                        key={i} 
                                        cx={x} 
                                        cy={y} 
                                        r="2" 
                                        fill="#a5b4fc" 
                                        className="hover:r-3 cursor-pointer transition-all" 
                                      />
                                    );
                                  })}
                                </>
                              );
                            })()}
                          </svg>
                        </div>
                      </div>
                      <span className="text-[10px] text-center text-slate-550 block font-mono select-none">
                        Latest Query Runs Timelines (ms)
                      </span>
                    </div>

                    {/* Cost saved analysis dashboard vs Cumulative Spend */}
                    <div className="bg-slate-950 border border-slate-800 rounded-xl p-5 shadow-xl flex flex-col justify-between h-[280px]">
                      <div>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-350 mb-1 flex items-center gap-1.5">
                          <DollarSign className="h-4 w-4 text-emerald-400" />
                          Cost Savings & Compression Analysis
                        </h4>
                        <p className="text-[11px] text-slate-450 font-sans">
                          Evaluating economic deflation attained through Model Tier Routing AND active Semantic Caches.
                        </p>
                      </div>

                      {/* Bar comparative visualization */}
                      <div className="space-y-4 py-2 font-mono text-[10px]">
                        
                        {/* Savings Bar */}
                        <div className="space-y-1.5">
                          <div className="flex justify-between items-center">
                            <span className="text-emerald-400 font-bold uppercase">Estimated Uncompressed Expense</span>
                            <span className="text-white font-bold">${analytics ? (analytics.totalCostUsd + analytics.costSavedUsd).toFixed(5) : "0.00000"}</span>
                          </div>
                          <div className="h-3.5 bg-slate-900 rounded-lg overflow-hidden border border-slate-800 p-0.5">
                            <div className="h-full bg-slate-600 rounded-full w-full" />
                          </div>
                        </div>

                        {/* Compressed Active Expense Bar */}
                        <div className="space-y-1.5">
                          <div className="flex justify-between items-center">
                            <span className="text-indigo-400 font-bold uppercase">Optimized Spent (Actual)</span>
                            <div className="flex items-center gap-1.5">
                              <span className="bg-indigo-950 text-indigo-300 font-bold px-1.5 rounded-sm">78% SAVINGS</span>
                              <span className="text-indigo-300 font-bold">${analytics ? analytics.totalCostUsd.toFixed(5) : "0.00000"}</span>
                            </div>
                          </div>
                          <div className="h-3.5 bg-slate-900 rounded-lg overflow-hidden border border-slate-800 p-0.5">
                            <div 
                              className="h-full bg-gradient-to-r from-indigo-500 to-indigo-600 rounded-full transition-all"
                              style={{ width: `${analytics && analytics.totalCostUsd > 0 ? Math.min((analytics.totalCostUsd / (analytics.totalCostUsd + analytics.costSavedUsd) * 100), 98) : 22}%` }}
                            />
                          </div>
                        </div>

                      </div>

                      {/* Technical Footnote as requested by guidelines to be standard and literal */}
                      <div className="bg-slate-900/60 p-2.5 rounded border border-slate-850 text-[10px] text-slate-400 leading-relaxed font-sans">
                        Our routing controller forwards simple requests as well as greeting validations strictly to high-speed Standard token tiers, preserving heavy Advanced parameters solely for complex database inferences.
                      </div>

                    </div>

                  </div>

                </motion.div>
              )}

            </AnimatePresence>
          </div>

        </section>

      </main>

      {/* FOOTER */}
      <footer className="border-t border-slate-800 py-6 mt-12 bg-slate-950/70 text-slate-500 text-xs text-center font-sans tracking-wide">
        <div className="max-w-7xl mx-auto px-4 flex flex-col md:flex-row items-center justify-between gap-3">
          <p className="font-semibold text-slate-400">
            Enterprise High-Throughput Agentic RAG • Role-Based Access Control Core
          </p>
          <div className="flex items-center gap-1.5 font-mono text-[10px]">
            <span>Latency Guard Threshold: 15ms</span>
            <span>•</span>
            <span>Row Filtration Isolation: Verified Integrity</span>
          </div>
        </div>
      </footer>

      {/* Real-time security violation toast alerts container */}
      <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-3 w-full max-w-sm sm:max-w-md pointer-events-none">
        <AnimatePresence>
          {toasts.map(toast => {
            return (
              <motion.div
                key={toast.id}
                initial={{ opacity: 0, x: 50, y: 10, scale: 0.95 }}
                animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
                exit={{ opacity: 0, x: 50, scale: 0.95 }}
                transition={{ type: "spring", stiffness: 350, damping: 25 }}
                className="pointer-events-auto bg-slate-950/95 border border-red-500/35 hover:border-red-500/50 rounded-xl shadow-2xl overflow-hidden backdrop-blur flex flex-col"
              >
                {/* Border Accent Header */}
                <div className="bg-red-500/10 px-4 py-2.5 border-b border-red-500/20 flex items-center justify-between gap-1 relative">
                  <div className="flex items-center gap-2">
                    <div className="bg-red-500/20 p-1.5 rounded-md text-red-400 shrink-0">
                      <Shield className="h-4 w-4 animate-pulse" />
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-bold tracking-wider text-red-400 font-mono">
                        Security Threat Isolated
                      </span>
                      <span className="text-[9px] font-mono text-slate-550 pl-2">
                        {toast.timestamp}
                      </span>
                    </div>
                  </div>
                  
                  <button 
                    onClick={() => setToasts(prev => prev.filter(t => t.id !== toast.id))}
                    className="text-slate-400 hover:text-white hover:bg-slate-900 p-1 rounded transition-colors cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Content body */}
                <div className="p-4 flex gap-3 text-xs">
                  <div className="text-red-400 shrink-0 mt-0.5">
                    <AlertTriangle className="h-5 w-5" />
                  </div>
                  <div className="space-y-1.5 w-full">
                    <div className="font-bold text-white tracking-tight">{toast.title}</div>
                    <div className="text-slate-305 font-medium font-sans leading-relaxed">{toast.message}</div>
                    
                    {/* User profile detail metadata */}
                    <div className="flex items-center gap-3 pt-2">
                      <div className="text-[10px] font-mono bg-red-950/80 text-red-350 border border-red-900/40 px-2 py-0.5 rounded flex items-center gap-1 leading-none">
                        <Lock className="h-2.5 w-2.5 shrink-0" />
                        <span>ROLE: {toast.role}</span>
                      </div>
                      <div className="text-[10px] font-mono bg-slate-900 border border-slate-850 text-slate-450 px-2 py-0.5 rounded leading-none">
                        CLEARANCE L{toast.clearanceLevel}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Bottom ticker simulating live enforcement */}
                <div className="h-0.5 bg-red-500 animate-[shrink-width_6s_linear_forwards]" />
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>

    </div>
  );
}
