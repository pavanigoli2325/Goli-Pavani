# 🎥 High-Throughput Agentic RAG System - Execution Walkthrough & Recording Guide

This document acts as a visual storyboard and execution guide. Since video files (.mp4/.mov) cannot be natively output from an AI agent's filesystem directly, this file provides a **detailed interactive script, storyboard layouts, and command step guides** to record a perfect 2-minute project submission or demo video for recruiters.

---

## 📺 Video Demo Structure (2-Minute Script)

To make an impactful screen recording of this enterprise system, we recommend structure following this timeline:

| Timestamp | Screen Target | Voiceover / Explanatory Goal |
| :--- | :--- | :--- |
| **00:00 - 00:20** | **Identity Profile Panel (Left)** | Introduce the system's focus: **Information Security (RBAC) in RAG Systems**. Show the user role card configured as a "Guest" or "Employee". |
| **00:20 - 00:50** | **Agent Query Console (Center)** | Query: *"What is the merger acquisition budget?"*. **Watch the Red Security Violation Toast alert immediately slide in** and showcase the system's pre-retrieval data isolation blocking the leak! |
| **00:50 - 01:25** | **Agent Query Console (Trace View)** | Run a valid query (e.g. operational hours). Zoom in on the **Multi-Agent Execution Trace** log displaying millisecond telemetry, query router decisions, and evaluation reasoning. |
| **01:25 - 01:45** | **Cost & Latency Telemetry Tab** | Show the live analytics panel, showing the cache hit ratios, tokens consumed, budget costs saved, and database performance timeline charts. |
| **01:45 - 02:00** | **Codebase Overview (.TS / React)** | Conclude by showing the clean full-stack architectural split (server-side security checking via Express + premium React layout). |

---

## 🕹️ Interactive Execution Walkdown (Step-by-Step)

Follow these direct steps to simulate a live execution rundown on your screen:

### 🎬 Scenario A: Triggering the RBAC Security Violation Toast
1. On the **left-hand sidebar**, set the **Active Gate Identity** role to **Guest (Clearance Level 1)**.
2. Observe the **Vector Database Audit Panel**. Notice that confidential documents (such as *Strategic Corporate Restructuring, HR Compensation, Source Code Encryption Keys*) show a red **[ISOLATED]** security padlock.
3. In the **Agent Query Console**, enter a sensitive query targeting a restricted document:
   > *"What is the targeted merger acquisition budget for Project Gemini-V?"*
4. Click **Run Agent** or press `Enter`.
5. **The Magic Moment**: A polished, bright red **"Security Threat Isolated"** real-time Toast Notification slides in from the bottom right corner with a warning countdown bar, alerting that a guest role attempted unauthorized access to row boundaries!
6. Click on the **1. Security Inspection Initialized** or the **🚨 Security Alert** steps in the Execution Trace to view detailed telemetry of the intercepted breach.

---

### 🎬 Scenario B: Standard Routing and Semantic Cache Hit Performance
1. In the **Agent Query Console**, run the query:
   > *"What are the standard operational hours for headquarters?"*
2. Look at the Metrics bar above the answer:
   * **Routed Tier**: `standard` (The system diagnosed it as a direct lookup, avoiding costs of an advanced reasoning model).
   * **Latency**: ~10ms to 200ms depending on CPU.
3. Now, click **Run Agent** again on the **exact same query**.
4. Observe the performance boost:
   * **Cache State**: flips to `HIT (0ms)`.
   * **Latency**: drops instantly to `1ms` to `8ms`.
   * **Voiceover/Demo note**: Showcase the Semantic Response caching mechanism, saving compute cycles and API token charges for repeated company inquiries.

---

### 🎬 Scenario C: Self-Correcting Loop (Term Reformulation)
1. Set your role to **Developer (Clearance Level 3)**.
2. In the query field, enter an unstructured or vague query with lots of noise terms:
   > *"can you please like find and show the core schedules about some db symmetric database encryption keys?"*
3. Press **Run Agent**.
4. Observe the **Multi-Agent Execution Log**:
   * Initial retrieval starts.
   * **Step 5: RAG Context Relevancy Evaluation** triggers a yellow caution tag indicating `INSUFFICIENT CONTEXT DETECTED`.
   * **Step 6: Self-Correction Loop Triggered** fires! The Query Rewriting Agent drops noise stopwords and reformulates the prompt to: `"db symmetric database encryption keys"`.
   * A second-pass retrieval query is automatically executed, successfully pulling the matching *"Source Code Encryption & Database Key Rotation"* document!
   * The final synthesized output displays detailed technical answers safely.

---

## 🎥 Recommended Free Recording Tools
If you want to record your screen directly from your browser workspace:
- **Loom** (Chrome Extension): Perfect for 5-minute video captures with camera bubbles.
- **OBS Studio** (Open-Source Desktop App): Best for high-definition lossless video capture.
- **Screenity** (Chrome Extension): Free, unlimited screen recorder with video annotations.
