/** Owner-run: pnpm book:test-tour -- --unit <name> [--time "YYYY/MM/DD HH:mm" --email <address> --phone <number> --confirm] */
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { loadSelectedProperty } from "@highland/property-config";
import { applySelectedConfig } from "../src/lib/selectedEnv";

const root = resolve(import.meta.dirname, "../..");
const path = process.env.PROPERTY_CONFIG_PATH;
if (!path) throw new Error("Set PROPERTY_CONFIG_PATH to the property config");
const { values } = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: { unit: { type: "string" }, time: { type: "string" }, email: { type: "string" }, phone: { type: "string" }, confirm: { type: "boolean", default: false } },
});
if (!values.unit) throw new Error("Name the apartment with --unit (or --unit TOUR)");
applySelectedConfig(loadSelectedProperty(resolve(root, path)).config);
const { ensureSchema } = await import("../src/lib/schema");
await ensureSchema();
const { runTestBooking } = await import("../src/lib/testBooking");
await runTestBooking({ ...values, unit: values.unit }, (line) => process.stdout.write(`${line}\n`));
process.exit(0);
