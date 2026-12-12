import api, { route } from "@forge/api";
import { analyzeContract, formatReport } from "./analyzer.js";

// Action 1 (GET): analyze pasted contract text. Pure rules, no LLM cost.
export async function analyzeText(payload) {
  const result = analyzeContract(payload?.contractText || "", { title: payload?.title || "Pasted contract" });
  return { report: formatReport(result), ...result };
}

// Action 2 (GET): fetch a Confluence page body and analyze it in place.
export async function analyzeConfluencePage(payload) {
  const pageId = String(payload?.pageId || "").trim();
  if (!/^\d+$/.test(pageId)) {
    return { error: "pageId must be the numeric Confluence page ID from the page URL." };
  }
  const response = await api.asUser().requestConfluence(
    route`/wiki/api/v2/pages/${pageId}?body-format=storage`,
    { headers: { Accept: "application/json" } }
  );
  if (!response.ok) {
    return { error: `Confluence returned ${response.status}. Check the page ID and that the app is installed on Confluence with read access.` };
  }
  const page = await response.json();
  const storage = page?.body?.storage?.value || "";
  const text = storage
    .replace(/<\/(p|h\d|li|tr)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/[ \t]+/g, " ");
  const result = analyzeContract(text, { title: page?.title || `Confluence page ${pageId}` });
  return { pageId, pageTitle: page?.title || null, report: formatReport(result), ...result };
}

// Action 3 (CREATE): turn findings into Jira follow-up issues.
export async function createFollowUps(payload) {
  const projectKey = String(payload?.projectKey || "").trim().toUpperCase();
  if (!/^[A-Z][A-Z0-9_]+$/.test(projectKey)) {
    return { error: "projectKey must be a Jira project key like LEGAL or OPS." };
  }
  const result = analyzeContract(payload?.contractText || "", { title: payload?.title || "Contract review" });
  if (result.error) return result;
  const created = [];
  for (const item of result.followUps.slice(0, 10)) {
    const response = await api.asUser().requestJira(route`/rest/api/3/issue`, {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify({
        fields: {
          project: { key: projectKey },
          summary: item.summary.slice(0, 240),
          issuetype: { name: "Task" },
          description: {
            type: "doc", version: 1,
            content: [{ type: "paragraph", content: [{ type: "text",
              text: `Created by Pasal from "${result.title}" (risk ${result.riskScore}/100). ${result.disclaimer}` }] }],
          },
        },
      }),
    });
    if (!response.ok) {
      return { error: `Jira returned ${response.status} creating issue ${created.length + 1}. Check project key and write:jira-work scope.`, created };
    }
    const issue = await response.json();
    created.push(issue.key);
  }
  return { created, riskScore: result.riskScore, verdict: result.verdict };
}
