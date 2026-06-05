export type UserRole = 'Admin' | 'HR' | 'Developer' | 'Compliance' | 'Guest' | 'Employee';

export interface UserIdentity {
  id: string;
  name: string;
  role: UserRole;
  clearanceLevel: number; // 1 = Public, 2 = Internal, 3 = Confidential, 4 = Secret
  department: string;
}

export interface SecurityPolicy {
  role: UserRole;
  allowedClearances: number[];
  accessibleDepartments: string[];
}

export interface RAGDocument {
  id: string;
  title: string;
  content: string;
  role: UserRole | 'All';
  clearance: number; // 1 = Public, 2 = Internal, 3 = Confidential, 4 = Secret
  author: string;
  department: string;
  embedding?: number[];
  createdAt: string;
}

export interface TraceStep {
  name: string;
  status: 'info' | 'success' | 'warning' | 'error';
  timestamp: string;
  durationMs: number;
  details: string;
  metadata?: any;
}

export interface RAGResult {
  query: string;
  refinedQuery?: string;
  roleUsed: UserRole;
  clearanceUsed: number;
  cached: boolean;
  modelTier: 'standard' | 'advanced';
  retrievedDocs: Omit<RAGDocument, 'embedding'>[];
  filteredDocsCount: number;
  evaluation: {
    relevant: boolean;
    confidence: number;
    reasoning: string;
  };
  response: string;
  metrics: {
    durationMs: number;
    totalCostUsd: number;
    tokensIn: number;
    tokensOut: number;
    latencyBreakdown: {
      securityCheck: number;
      routing: number;
      embedding: number;
      retrieval: number;
      evaluation: number;
      generation: number;
    };
  };
  trace: TraceStep[];
  potentialSecurityViolation?: boolean;
  violationReason?: string;
  violationTargetDocTitle?: string;
}

export interface SystemAnalytics {
  totalQueries: number;
  cacheHits: number;
  totalCostUsd: number;
  totalTokens: number;
  totalLatencyMs: number;
  securityViolationsStopped: number;
  queriesByRole: Record<string, number>;
  queriesByTier: Record<string, number>;
  latencyHistory: number[];
  costSavedUsd: number;
}
