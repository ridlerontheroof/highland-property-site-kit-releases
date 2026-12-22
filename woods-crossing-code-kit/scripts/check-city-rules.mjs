import { formatCityRuleError, scanBuiltDirectoryForCityRules } from "../lib/jurisdiction/index.mjs";
import { loadSelected, publicDir } from "./lib-selected-property.mjs";

const { config } = await loadSelected();
const result = await scanBuiltDirectoryForCityRules(config, publicDir);
if (!result.ok) throw new Error(formatCityRuleError(result));
process.stdout.write(`city/state copy rules passed for ${result.location.locality}, ${result.location.regionCode}: ${result.rulesApplied.join(", ") || "none apply"} (${result.filesScanned} files)\n`);
