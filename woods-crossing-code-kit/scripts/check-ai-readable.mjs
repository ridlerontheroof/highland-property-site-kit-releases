import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { checkAiReadable, lintHardcodedFacts } from "../lib/ai-readable/check.mjs";
import { buildInfoPath, loadSelected, publicDir, root } from "./lib-selected-property.mjs";

const selected = await loadSelected();
const buildInfo = JSON.parse(await readFile(buildInfoPath, "utf8"));
const result = await checkAiReadable({ ...selected, publicDir, buildInfo, draft: process.env.CONTENT_PHASE === "build" });
const errors = [...result.errors, ...await lintHardcodedFacts([resolve(root, "web/src/pages"), resolve(root, "web/src/components")], root)];
if (errors.length) throw new Error(`check:ai-readable failed (${errors.length}):\n- ${errors.join("\n- ")}`);
process.stdout.write(`AI-readable files are current: ${result.files} files for ${result.pages} pages\n`);
