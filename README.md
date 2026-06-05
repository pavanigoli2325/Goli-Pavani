# High-Throughput Agentic RAG System with Role-Based Access Control (RBAC)

This is a production-ready, enterprise-grade **Multi-Agent Retrieval-Augmented Generation (RAG)** application engineered to solve real-world problems surrounding **Information Security, Latency, and Cost Management** in LLM systems.

---

## 🎨 Design Philosophy & Conceptual Architecture

Modern RAG pipelines are often insecure black boxes that query and retrieve database rows indiscriminately of who sent the query. This project showcases how to prevent data leaks and maintain low latency using **dynamic security filters, routing policies, and self-correcting loops**:

```
                  [User Injects Query]
                           │
                           ▼
          [Phase 1: Security Inspection Gate]
           - Enforces row-level metadata filters
           - Limits context Pool based on user role/clearance
                           │
                           ▼
          [Phase 2: Router Agent (Cost/Latency)]
           - Determines model tier ('standard' vs 'advanced')
           - Bypasses vector DB entirely for conversational hooks
                           │
                           ▼
          [Phase 3: Secure Vector Retrieval]
           - Computes cosine similarity of isolated rows
                           │
                           ▼
        [Phase 4: Relevance & Rationale Evaluator]
           - Diagnoses if context answers user query
                /                      \
      (Insuffient Context)          (Context Enough)
              /                          \
             ▼                            ▼
  [Phase 5: Self-Correcting Loop]   [Phase 6: Generative RAG Synthesis]
  - Search term reformulation        - Citation mapping
  - Second-pass recovery            - Final Markdown render
```

---

## 🚀 Key Engineering Demonstrations

1. **Row-Level Metadata Filtering (Information Security)**:
   - Filters the vector database space *before* querying so users can never pull document vectors containing clearances above their level or restricted role properties.
   - Restricts data isolation to block unauthorized cross-tenant retrieval.

2. **Cost & Latency Optimization (Token Dynamic Router)**:
   - Lowers inference costs by analyzing the complexity of incoming queries.
   - Bypasses vector retrieval completely and delegates simple inquiries to a high-speed small language model tier (Standard).
   - Escalates only multi-document analytical queries to the higher-reasoning heavy inference models (Advanced).

3. **Self-Correcting Retrieval (Multi-Step Agentic Loops)**:
   - Evaluates retrieved matches with a relevance score checkpoint.
   - If initial similarity scores fall below the target confidence threshold (indicating context-scarcity), an agent reformulates the query terms, strips stopwords, and runs a second-pass recovery query to capture missing files.

4. **Detailed Live Telemetry Dashboard**:
   - Live metrics track millisecond latency breakdowns, token-in/token-out indicators, cumulative cost calculations, cache hit/miss ratio, and security violations blocked.

---

## 🛠️ The Tech Stack

- **Frontend**: React (v19), Tailwind CSS, Lucide Icons, and Motion transitions.
- **Backend**: Express + Vite Middleware with TypeScript support.
- **AI/LLM Engine**: Google Gemini API via `@google/genai` (SDK v2.4.0) with local mathematical fallbacks.
- **Vector Datastore Model**: High-performance semantic indexing with native Gemini embeddings, backed by a local TF cosine similarity matrix for high-speed offline capabilities.

---

## 📦 How to Upload This Project to GitHub

Here are step-by-step instructions to push this workspace directly to your personal GitHub repository.

### Step 1: Create a Repository on GitHub
1. Open your web browser and go to [GitHub](https://github.com).
2. Log in and click the **"+"** icon in the upper-right corner, then select **"New repository"**.
3. Set your repository name (e.g., `agentic-rag-rbac-system`).
4. Keep it **Public** (recommended for recruiters) or **Private**.
5. Leave "Initialize this repository with..." options (README, .gitignore, license) **unchecked** since these files already exist in this workspace.
6. Click **"Create repository"** and copy the HTTPS URL (e.g., `https://github.com/your-username/agentic-rag-rbac-system.git`).

### Step 2: Initialize Git in your Workspace Project
Open your local terminal inside this project directory and run the following command sequence:

```bash
# Initialize a local Git database instance
git init

# Add all files to the staging index
git add .

# Create the first initial staging snapshot
git commit -m "feat: initial release of agentic RAG with RBAC security matrix"

# Rename the primary workspace branch to main
git branch -M main
```

### Step 3: Link and Push to GitHub
```bash
# Add your copied GitHub repository URL as origin
git remote add origin https://github.com/your-username/agentic-rag-rbac-system.git

# Verify remote configuration
git remote -v

# Push the codebase directly to main
git push -u origin main
```

*Note: If you have multi-factor authentication (MFA) enabled on GitHub, use a [Personal Access Token (PAT)](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens) instead of your account password when prompted for credentials in the command terminal.*

---

## 🖥️ Local Development Setup

To run this project locally on your machine, follow these simple directions:

### Prerequisites
Make sure you have Node.js (v18+) and npm installed on your system.

### Running the App
1. **Clone the repository** (after pushing to your GitHub):
   ```bash
   git clone <your-repo-url>
   cd <your-repo-folder>
   ```
2. **Install all dependencies**:
   ```bash
   npm install
   ```
3. **Configure API Secrets**:
   Copy `.env.example` to a new `.env` file and insert your Gemini API Key:
   ```env
   GEMINI_API_KEY="YOUR_ACTUAL_GEMINI_API_KEY_HERE"
   ```
4. **Boot Up the Server**:
   ```bash
   npm run dev
   ```
5. **Open Sandbox in Browser**:
   Open [http://localhost:3000](http://localhost:3000) to view and test the application interface live.
