# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: veridex-e2e.spec.ts >> 2. Jury Sandbox (/jury-sandbox — Zero-Login 3-Agent Code Audit) >> Negative: Real but completely mismatched repository (octocat/Hello-World against full-stack escrow requirements) fails audit with ₹0 permitted disbursement
- Location: tests/veridex-e2e.spec.ts:302:3

# Error details

```
Error: browserType.launch: Executable doesn't exist at /ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell
╔════════════════════════════════════════════════════════════╗
║ Looks like Playwright was just installed or updated.       ║
║ Please run the following command to download new browsers: ║
║                                                            ║
║     npx playwright install                                 ║
║                                                            ║
║ <3 Playwright Team                                         ║
╚════════════════════════════════════════════════════════════╝
```