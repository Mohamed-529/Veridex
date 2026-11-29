# Veridex — Cinematic Desktop Product Demo Plan (`/brag-slim`)

## 1. Product Brief & Truthfulness Guardrails

- **What is it:** Veridex is an evidence-to-settlement orchestration platform for software contracts that inspects real GitHub deliverables with three AI agents, applies a deterministic payout policy, requires human sign-off, and executes Razorpay Test Mode authorization & capture with a SHA-256 hash-chained Evidence Passport.
- **Who is it for:** Software clients commissioning milestone-based builds and independent developers delivering verifiable GitHub work who want proof-gated payments instead of blind trust.
- **What sets it apart:** Every milestone moves through real GitHub repository inspection, three independent advisory AI agents (Evidence, Risk, Arbitrator), a deterministic policy engine, mandatory human approval, genuine Razorpay Test Mode API authorization/capture, a thermal settlement receipt, and a tamper-evident SHA-256 Evidence Passport.
- **Visual Hook:** Opens on a crisp 1440×900 desktop wide shot of the live Veridex editorial landing page (`https://veridex.embarko.app`), scrolls smoothly through the 3D escrow lifecycle and capabilities, then proves real GitHub code verification in the zero-login Jury Sandbox before following one complete end-to-end client-to-developer contract lifecycle.
- **One-Line Share Caption:** Don't pay on promises—Veridex verifies real GitHub deliverables with three AI agents, enforces deterministic milestone rules, and seals every human-approved Razorpay settlement in a SHA-256 Evidence Passport.
- **Tone:** `polished` + `cinematic` — executive fintech & developer-infrastructure launch pacing with dynamic camera choreography (wide → medium → close-up → smooth zoom-out transitions), subtle vector cursor guidance, and an original warm-ivory fintech score on a 100 BPM beat grid.
- **Strict Truthfulness & Privacy Guardrails:**
  - Recorded live against `https://veridex.embarko.app` and `https://veridex-frb1.onrender.com` with MongoDB Atlas persistence.
  - Uses dedicated fictional showcase accounts (`Maya Kapoor` as Client, `Arjun Nair` as Developer) — zero personal credentials, API keys, tokens, or real user records exposed.
  - Clearly identifies all transactions as **Razorpay Test Mode (no real money transferred)** and sandbox previews as non-settlement previews.
  - Never fabricates agent outputs, payment captures, receipts, or audit hashes.

## 2. Format, Camera Rig & Audio Spec

- **Capture Resolution:** `1440 × 900` desktop viewport @ `1.5×` DPR (`2160 × 1350` supersampled capture) so close-up zooms up to `1.55×` retain native pixel clarity when rendered to **`1440 × 900`, `30 fps`, H.264 `yuv420p`**.
- **Dynamic Camera System:**
  - Every scene logs exact bounding boxes and timestamps for zoom cues (typing requirements, developer selection, Create/Accept Contract buttons, GitHub submission, Evidence/Risk/Arbitrator agents individually, Human Approval, Razorpay Checkout & status, Top-to-Bottom Receipt Document Scan, and SHA-256 Evidence Passport).
  - FFmpeg renders smooth cubic ease-in-out zoom & pan keyframes (`lanczos` resampling) with crisp dark-emerald dip/fade transitions aligned to the 100 BPM beat grid.
- **Audio:** Original warm-ivory fintech bed at `100 BPM` (`0.60s` quarter note, `Fmaj7 → Cmaj7 → Dm7 → Am7`, subtle soft pulse, gentle harmonic scene chimes in key, `-20 dBFS` mix, AAC stereo `48 kHz`, `160 kbps`).

## 3. 8-Scene Storyboard

| Scene | Focus & Live Interactions | Camera Choreography |
|---|---|---|
| **Scene 1** | **Veridex Introduction (`/`)**: Hero pitch, 3D escrow lifecycle, platform capabilities, evidence verification concept, onboarding, footer. | Wide establishing shot → smooth top-to-bottom scroll with medium close-ups on 3D pipeline & capabilities → zoom out to transition. |
| **Scene 2** | **Jury Sandbox (`#jury-sandbox`)**: Reject mismatched repo (`octocat/Hello-World` → ₹0 blocked), then inspect real `Mohamed-529/Veridex` with Evidence, Risk, Arbitrator outputs, policy decision, and sandbox payment preview. | Close-up on repo & requirement inputs → medium shot on rejection & 3-agent pass → zoom out into authenticated app. |
| **Scene 3** | **Client Creates a Contract**: Sign in as real Client (`Maya Kapoor`), view Dashboard, open Contract Creation, progressively type readable project requirements, inspect fixed amount/milestones/criteria, browse Developer Marketplace (`Arjun Nair`), hire & activate contract. | Close-up while typing requirements naturally → wide view of contract → close-up on Developer profile & Hire/Create Contract button. |
| **Scene 4** | **Developer Accepts & Submits Real Work**: Sign in as real Developer (`Arjun Nair`), inspect incoming contract terms, click `Accept Contract & Start`, submit real `https://github.com/Mohamed-529/Veridex` evidence + commit/branch/live URL. | Medium shot on terms → tight close-up on `Accept Contract` button → close-up on GitHub repo input & Submit button. |
| **Scene 5** | **Three-Agent Verification (Technical Highlight)**: Inspect real **Evidence Agent**, **Risk Agent**, and **Arbitrator Agent** outputs separately, plus Deterministic Policy Engine & AI Decision Inspector. | Dedicated individual close-up on Evidence Agent → Risk Agent → Arbitrator Agent → Policy Engine & AI Decision Inspector. |
| **Scene 6** | **Client Approval & Razorpay Test Mode Payment**: Return to Client account, review findings, complete genuine Razorpay Test Mode Checkout (`payment_capture: 0` → `AUTHORIZED`), click Human Approval & Capture (`CAPTURED` in Test Mode). | Close-up on Human Approval action → focused view of live Razorpay Test Mode Checkout & server-verified `CAPTURED` status. |
| **Scene 7** | **Payment Receipt — Cinematic Hero Moment**: Open generated Settlement Receipt, trigger clean print reveal, and perform slow cinematic top-to-bottom document scan across header, project ID, client/developer details, amounts, transaction refs, and verification barcode. | Wide overview → slow zoom into header → smooth vertical pan top-to-bottom with deliberate pauses on each section → pull back to clean wide shot. |
| **Scene 8** | **Evidence Passport (`/trust`) & Outro**: Inspect tamper-evident Evidence Passport showing contract creation, acceptance, evidence, AI evaluation, human approval, payment transitions, and SHA-256 hash chain. | Wide establishing shot → close-ups on SHA-256 hash-chain & lifecycle entries → cinematic closing wide shot of Veridex. |

## 4. Deliverables

- `brag-plan.md` (this storyboard & technical plan)
- `scripts/record_veridex_cinematic_demo.mjs` (reproducible Playwright + FFmpeg dynamic-camera desktop showcase pipeline)
- Timestamped `brag-output-<timestamp>/brag.mp4` (`1440×900`, `30 fps`, H.264 + AAC, poster baked as frame 0)
- Timestamped `brag-output-<timestamp>/brag.jpg` (settled poster frame)
- Timestamped `brag-output-<timestamp>/share-copy.txt` (postable launch copy)
- Timestamped `brag-output-<timestamp>/work/` (scene captures, verification stills, mid-transition checks, camera keyframe logs)
