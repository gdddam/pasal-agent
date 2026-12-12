# Pasal — Indonesian contract-risk agent for Rovo, Confluence & Jira

**Codegeist 2026 entry** · Category: Apps for Business Teams · Bonus: Best Agents (Rovo/Assignable) + Best app with Atlassian MCP

Pasal ("article/clause" in Indonesian) is a Forge app that gives legal,
operations, and campus teams contract triage where the work already lives:
in Rovo chat, on Confluence contract pages, and as tracked Jira follow-ups.

## What it does

1. **Analyze contract text** — paste an Indonesian or English agreement;
   Pasal returns a 0–100 risk score, a sign / caution / do-not-sign verdict,
   and evidence-backed findings (the exact clause), why each matters, and
   the concrete negotiation ask.
2. **Analyze a Confluence page** — give a page ID; Pasal fetches the page
   body via the Confluence REST API and analyzes it in place.
3. **Create Jira follow-ups** — one Task per finding in your project, so
   negotiation asks become owned, tracked work instead of chat history.

The same three actions are exposed three ways: a `rovo:agent` teammate,
reusable Forge `action` modules, and a `rovo:mcp` server so MCP clients and
Rovo Studio agents can invoke them as tools.

## Why deterministic rules, not another LLM wrapper

Legal teams must audit *why* something was flagged. Pasal's analyzer
(`src/analyzer.js`) is a transparent rule engine for Indonesian contract
language: uncapped liability, unilateral termination, auto-renewal,
percentage penalties, IP transfer, perpetual confidentiality, foreign
governing law/forum, 90+ day payment terms, non-competes, personal-data
processing under UU PDP No. 27/2022, and missing force-majeure /
dispute-resolution clauses. No Forge LLM credits, no external calls, no
contract text leaving Atlassian. Rovo provides the conversation and context;
Pasal provides the auditable judgment. It is triage, not legal advice, and
says so in every report.

## Run the analyzer locally (no Atlassian account needed)

```bash
npm test          # 4 tests: risky vs balanced Indonesian contracts
node demo.mjs     # full risk report for sample-contract.txt
```

## Deploy to Forge (owner steps)

```bash
npm install -g @forge/cli@latest   # >= 13.3.0 for rovo:mcp
forge login                        # Atlassian account, Rovo activated
forge register                     # writes the real app id into manifest.yml
npm install
forge lint --fix                   # confirm scopes
forge deploy
forge install                      # install on Jira AND Confluence (cross-product)
forge sharing enable               # create the judges' installation link
```

Scopes: `read:page:confluence`, `read:confluence-content.all`,
`read:jira-work`, `write:jira-work`.

## Judge test script (5 minutes)

1. Install from the sharing link on a site with Rovo, Jira, Confluence.
2. Open Rovo, pick **Pasal**, paste `sample-contract.txt`, ask
   "Review this contract for risky clauses."
3. Expect a high risk score, DO NOT SIGN verdict, quoted evidence clauses.
4. Create a Confluence page with the sample text; ask Pasal to analyze its
   page ID.
5. Ask Pasal to create follow-ups in a Jira project; confirm Tasks appear.
6. Optional MCP check: connect an MCP client / Rovo Studio agent and invoke
   `analyze-contract-text` as a tool.

## Architecture

- `manifest.yml` — `rovo:agent` + `rovo:mcp` + 3 `action` + 3 `function`
  modules, least-privilege scopes.
- `src/analyzer.js` — pure, tested rule engine (no I/O).
- `src/index.js` — Forge handlers: text analysis, Confluence fetch
  (`api.asUser().requestConfluence`), Jira issue creation
  (`api.asUser().requestJira`). User-context calls respect existing
  permissions; nothing is read the user cannot already see.

## Limits, honestly

Rule-based triage catches known clause patterns in Indonesian/English; it
does not understand novel drafting, scanned PDFs, or attachments. Findings
are a negotiation checklist for a human advocate, not a legal opinion.
