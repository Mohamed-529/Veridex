# Veridex — 3-Minute Mobile Showcase Plan (`/brag-slim`)

## 1. Product Brief & Truthfulness Guardrails

- **What is it:** Veridex is a milestone-governed software verification and settlement orchestration platform that inspects real GitHub source code with a Tri-Agent AI before human-approved Cashfree Sandbox settlement.
- **Who is it for:** Software clients commissioning custom builds and independent developers delivering code milestones who want verifiable technical proof before funds move.
- **What sets it apart:** Zero-tolerance repository and AST inspection that catches mismatched repositories at `₹0.00` blocked, deterministic policy caps, mandatory human-in-the-loop sign-off, and a transparent 6-stage Cashfree PG Sandbox settlement ledger.
- **Visual Hook:** Opens on the Warm Ivory & Deep Forest Emerald mobile landing screen and launches a completely blank 3-step verification wizard (`#jury-sandbox`) — immediately proving a mismatched repo (`octocat/Hello-World`) is blocked at `₹0.00` before `Mohamed-529/Veridex` passes `3/3` (`99.1% Match`).
- **One-Line Share Caption:** Ship code, not promises: Veridex audits real GitHub commits with three verification agents and gates every Cashfree Sandbox payout behind human sign-off.
- **Tone:** `polished` — clear, confident fintech editorial pacing with crisp touch-cursor guidance and clean emerald/rose status feedback.
- **Strict Truthfulness & Privacy Rules:**
  - Shows **Cashfree PG Sandbox (Test Mode)** workflows strictly as implemented (`FUNDED_IN_SANDBOX`, `SETTLED_IN_SANDBOX`, `testsuccess@gocash`), preserving the on-screen disclosure (*"Does not execute live bank money movement or custodial escrow"*).
  - Never fabricates live bank transfers, custodial escrow holds, or unimplemented server endpoints.
  - Zero `"Demo Mode"` or `"Demo"` labels anywhere in captions, overlays, or script logs.
  - Uses sandbox stand-in identities and triggers the UI **Privacy Blur (`🔒 Blur for Video`)** toggle on-camera over sensitive payment/bank fields in the receipt and 6-stage ledger.

## 2. Visual Identity & Mobile Format

- **Format:** Portrait Mobile (`390 × 844` CSS px @ `2×` DPR → **`780 × 1688`**, `30 fps`, H.264 `yuv420p`, `180.0s` / `5400` frames).
- **Palette & Typography (inherited directly from source):**
  - Warm Ivory `#F7F5EE`, Crisp White `#FFFFFF`, Stone Border `#E6E2D6`
  - Deep Forest Emerald `#146C4E` / `#123126`, Emerald Mint `#34D399`
  - Editorial Headings: `Playfair Display` + Clean UI Sans: `Inter` + Telemetry: `JetBrains Mono`
- **Vertical Mobile Safe Zones (`390×844` viewport):**
  - Top sticky header: `y: 0–56px` (sticky `/reviews` sub-stepper adds `y: 56–108px`).
  - Bottom floating circular navigation button (`mobile-morphing-nav-pill`): `y: 736–792px`.
  - Floating caption bar (`#brag-caption`): positioned cleanly at `bottom: 122px` (`y ~ 658–722px`, width `calc(100% - 28px)`, max `362px`, `border-radius: 14px`) so it sits cleanly above the mobile bottom navigation button and avoids top headers and Reels/Shorts overlays. Visual stills from every scene + mid-transitions are inspected before finalizing.

## 3. 180-Second Scene-by-Scene Storyboard (Beats at 100 BPM / 0.6s Grid)

| Scene | Time | Dur | Beat / UI Flow |
|---|---|---|---|
| **1** | `0:00 – 0:15` | `15s` | **Hook & Blank 3-Step Jury Wizard (`/` → `#jury-sandbox`)**: Editorial mobile landing hero & 3D verification pipeline → tap `45-Sec Jury Live Test` → Step 1 opens 100% blank (`Feature 1`, `Feature 2`, `Feature 3`, Spec/PDF box, Repo URL). |
| **2** | `0:15 – 0:31` | `16s` | **Strict Rejection + 3/3 Real GitHub AST Pass**: Test mismatched repo (`octocat/Hello-World`) → `0/3 · ₹0.00 Blocked (ESCROW BLOCKED)` → reset cleanly to blank Step 1 → run `Mohamed-529/Veridex` → Tri-Agent inspection passes `99.1% Match`. |
| **3** | `0:31 – 0:46` | `15s` | **Sandbox Checkout & Thermal Receipt (`#jury-sandbox` Step 3)**: Run Cashfree test order (`CF_ORDER_JURY01` · `₹2,500`) → Approve & Settle Sandbox Payout (`₹2,275` · `SETTLED_IN_SANDBOX`) → inspect 6-stage ledger & thermal receipt → return to Landing. |
| **4** | `0:46 – 1:06` | `20s` | **Client & Developer Registration / Login (`/auth`)**: Tap `Start Escrow` → show `Client (Hiring)` & `Developer (Building)` account registration form (`CREATE_ACCOUNT`) → switch to `Sign in` (`SIGN_IN`) → authenticate Client workspace (`Elena Vance`). |
| **5** | `1:06 – 1:26` | `20s` | **Client Contract Creation & Developer Assignment (`/contracts`)**: Tap `+ Create New Contract` → populate `Veridex Core Milestone` (`₹2,500`, 3 acceptance gates: PR, CI, Security) → assign Developer `Mohamed-529` → confirm contract active on `/contracts`. |
| **6** | `1:26 – 1:54` | `28s` | **Cashfree Sandbox Funding, Developer Acceptance & GitHub Submission**: Client opens `Pay via Cashfree Sandbox (₹2,500)` → selects `testsuccess@gocash` → completes Cashfree Sandbox payment (`FUNDED_IN_SANDBOX`) → switches role to `Developer` → accepts contract → submits `Mohamed-529/Veridex` on `/reviews` & triggers Tri-Agent AI. |
| **7** | `1:54 – 2:24` | `30s` | **Source-Code Inspection & Independent Client Approval (`/reviews` Stages 2–3)**: Inspect Evidence Agent source file checks, Risk Agent CVE scan (`NONE`), and Arbitrator advisory (`99.1% Match`) → switch back to `Client` → independent human sign-off (`Approve & Release Cashfree Sandbox Payout (₹2,275)`). |
| **8** | `2:24 – 3:00` | `36s` | **6-Stage Settlement Ledger, Privacy Receipt & Evidence Ledger (`/reviews` Stage 4 → `/intelligence`)**: Inspect all 6 emerald nodes (`CLIENT → CASHFREE SANDBOX PAYMENT → FUNDED_IN_SANDBOX → HUMAN SIGN-OFF → SETTLEMENT WORKFLOW → SETTLED_IN_SANDBOX`), Cashfree Sandbox disclosure, toggle `🔒 Blur for Video` on receipt, then open AG Grid Evidence & Financial Decision Ledger (`/intelligence`). |

Total Duration: **`180.0s` (`5400` frames @ `30 fps`)**.

## 4. Audio Plan

- Soft minimal warm-ivory fintech bed at `100 BPM` (`0.60s` quarter note) built directly in FFmpeg from clean sine/triangle chords (`Fmaj7 → Cmaj7 → Dm7 → Am7`, subtle low-pass warmth, `-22 dBFS`) with gentle filtered cut chimes at each of the 8 scene boundaries (`-18 dBFS`), mixed into AAC stereo (`48 kHz`, `128 kbps`) so sound never clips or fights UI readability.

## 5. Deliverables

- `brag-plan.md` (this plan)
- `scripts/record_veridex_showcase.mjs` (updated `390×844 @ 2×` mobile showcase script)
- `brag-output/brag.mp4` (`780×1688`, `30fps`, `180.0s`)
- `public/brag.mp4` (synced web playback copy)
- `brag-output/brag.jpg` (settled poster frame, baked as frame 0 of `brag.mp4`)
- `brag-output/share-copy.txt` (postable launch copy)
- `brag-output/work/` (verified scene stills & mid-transition inspection captures)
