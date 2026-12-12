// Pasal — deterministic Indonesian contract-clause risk analyzer.
// No LLM, no external calls: auditable rules a legal team can inspect.

const RULES = [
  { id: "unlimited-liability", level: "high", category: "Liability",
    patterns: [/tanggung jawab[^.]{0,60}(tidak terbatas|tanpa batas|sepenuhnya)/i, /unlimited liability/i, /menanggung seluruh (kerugian|biaya)/i],
    why: "Liability appears uncapped or one-sided.",
    ask: "Cap liability at a fixed multiple of contract value and make it mutual." },
  { id: "unilateral-termination", level: "high", category: "Termination",
    patterns: [/sepihak[^.]{0,50}(mengakhiri|memutuskan|membatalkan)/i, /(mengakhiri|memutuskan|membatalkan)[^.]{0,60}sepihak/i, /berhak mengakhiri[^.]{0,60}kapan saja/i, /mengakhiri[^.]{0,60}tanpa pemberitahuan/i, /terminate[^.]{0,40}at any time/i],
    why: "One party can end the agreement at will.",
    ask: "Require written notice period and cure period for both sides." },
  { id: "auto-renewal", level: "medium", category: "Term & renewal",
    patterns: [/diperpanjang (secara )?otomatis/i, /perpanjangan otomatis/i, /auto[- ]?renew/i],
    why: "Contract renews automatically; teams miss exit windows.",
    ask: "Add a reminder obligation and a clear opt-out window before renewal." },
  { id: "penalty", level: "medium", category: "Penalty & late fees",
    patterns: [/denda[^.]{0,40}(\d+[.,]?\d*\s*%|persen)/i, /sanksi (administratif|finansial)/i, /late fee/i],
    why: "Percentage penalties can compound beyond the deal value.",
    ask: "Cap total penalties and exclude delays caused by the counterparty." },
  { id: "ip-transfer", level: "high", category: "Intellectual property",
    patterns: [/seluruh hak kekayaan intelektual[^.]{0,60}(menjadi milik|beralih)/i, /mengalihkan seluruh hak/i, /all intellectual property[^.]{0,40}(belongs|transfers)/i],
    why: "All IP transfers away, possibly including pre-existing work.",
    ask: "Limit transfer to deliverables paid for; keep background IP with its owner." },
  { id: "confidentiality-onesided", level: "medium", category: "Confidentiality",
    patterns: [/wajib menjaga kerahasiaan[^.]{0,80}tanpa batas waktu/i, /kerahasiaan[^.]{0,40}selamanya/i, /perpetual confidentiality/i],
    why: "Confidentiality has no time limit.",
    ask: "Set a 2–5 year confidentiality period with standard carve-outs." },
  { id: "governing-law-foreign", level: "medium", category: "Governing law & forum",
    patterns: [/hukum (negara|republik) (singapura|belanda|inggris|amerika)/i, /arbitrase di (singapura|hong kong|london)/i, /governed by the laws of (singapore|england|the netherlands)/i],
    why: "Foreign governing law/forum raises dispute cost for an Indonesian team.",
    ask: "Prefer Indonesian law and a local forum, or price the foreign-forum risk in." },
  { id: "payment-terms-long", level: "medium", category: "Payment",
    patterns: [/pembayaran[^.]{0,60}(90|120|180)\s*hari/i, /net\s*(90|120)/i, /dibayar[^.]{0,40}setelah[^.]{0,30}(90|120)/i],
    why: "Very long payment terms strain cash flow.",
    ask: "Negotiate 30 days, milestone payments, or a late-payment right." },
  { id: "non-compete", level: "high", category: "Non-compete",
    patterns: [/dilarang[^.]{0,60}(usaha sejenis|kompetitor|pesaing)/i, /non[- ]?compete/i, /tidak boleh bekerja[^.]{0,40}sejenis/i],
    why: "Non-compete may block future work beyond this deal.",
    ask: "Narrow scope, territory, and duration; carve out existing clients." },
  { id: "personal-data", level: "high", category: "Personal data (UU PDP)",
    patterns: [/data pribadi/i, /personal data/i, /memproses data[^.]{0,40}pengguna/i],
    why: "Personal-data processing triggers UU PDP No. 27/2022 obligations.",
    ask: "Add a data-processing addendum: purpose, security, breach notice, deletion." },
  { id: "force-majeure-missing", level: "low", category: "Force majeure",
    patterns: [], absentCheck: /keadaan kahar|force majeure/i,
    why: "No force-majeure clause found.",
    ask: "Add force majeure with notice and termination rights if it drags on." },
  { id: "dispute-missing", level: "low", category: "Dispute resolution",
    patterns: [], absentCheck: /penyelesaian sengketa|musyawarah|arbitrase|pengadilan/i,
    why: "No dispute-resolution path found.",
    ask: "Add escalation: musyawarah, mediation, then a named forum." },
];

const SCORE = { high: 25, medium: 12, low: 5 };

function splitClauses(text) {
  return String(text || "")
    .replace(/\r/g, "")
    .split(/\n{1,2}|(?=Pasal\s+\d+)|(?=Article\s+\d+)/i)
    .map((s) => s.trim())
    .filter((s) => s.length > 20);
}

export function analyzeContract(text, { title = "Untitled document" } = {}) {
  const clean = String(text || "").trim();
  if (clean.length < 80) {
    return { title, error: "Text too short to analyze. Paste the contract text or a Confluence page with clause content.", findings: [] };
  }
  const clauses = splitClauses(clean);
  const findings = [];
  for (const rule of RULES) {
    if (rule.absentCheck) {
      if (!rule.absentCheck.test(clean)) {
        findings.push({ rule: rule.id, level: rule.level, category: rule.category, evidence: "(clause not found in document)", why: rule.why, ask: rule.ask });
      }
      continue;
    }
    for (const clause of clauses) {
      if (rule.patterns.some((p) => p.test(clause))) {
        findings.push({ rule: rule.id, level: rule.level, category: rule.category, evidence: clause.slice(0, 280), why: rule.why, ask: rule.ask });
        break;
      }
    }
  }
  const order = { high: 0, medium: 1, low: 2 };
  findings.sort((a, b) => order[a.level] - order[b.level]);
  const riskScore = Math.min(100, findings.reduce((sum, f) => sum + SCORE[f.level], 0));
  const verdict = riskScore >= 50 ? "DO NOT SIGN YET — negotiate high-risk clauses first"
    : riskScore >= 25 ? "SIGN WITH CAUTION — resolve medium risks or price them in"
    : "LOW RISK — standard review still recommended";
  const followUps = findings.map((f, i) => ({
    summary: `[${f.level.toUpperCase()}] ${f.category}: ${f.ask}`,
    priority: f.level === "high" ? "Highest" : f.level === "medium" ? "Medium" : "Low",
    order: i + 1,
  }));
  return {
    title, clausesScanned: clauses.length, riskScore, verdict,
    counts: { high: findings.filter(f => f.level === "high").length, medium: findings.filter(f => f.level === "medium").length, low: findings.filter(f => f.level === "low").length },
    findings, followUps,
    disclaimer: "Pasal is a triage assistant, not legal advice. A qualified Indonesian advocate should review before signing.",
  };
}

export function formatReport(result) {
  if (result.error) return result.error;
  const lines = [
    `# Pasal risk report — ${result.title}`,
    `Risk score: ${result.riskScore}/100 · ${result.verdict}`,
    `Clauses scanned: ${result.clausesScanned} · High ${result.counts.high} · Medium ${result.counts.medium} · Low ${result.counts.low}`,
    "",
  ];
  for (const f of result.findings) {
    lines.push(`## [${f.level.toUpperCase()}] ${f.category}`, `Evidence: "${f.evidence}"`, `Why it matters: ${f.why}`, `Ask for: ${f.ask}`, "");
  }
  lines.push(result.disclaimer);
  return lines.join("\n");
}
