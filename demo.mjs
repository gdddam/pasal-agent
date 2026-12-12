import { analyzeContract, formatReport } from "./src/analyzer.js";
import { readFileSync } from "node:fs";
console.log(formatReport(analyzeContract(readFileSync("sample-contract.txt","utf8"),{title:"Sample vendor agreement"})));
