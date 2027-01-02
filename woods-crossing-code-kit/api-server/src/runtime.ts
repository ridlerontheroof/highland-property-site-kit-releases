import { resolve } from "node:path";
import { loadSelectedProperty, publicPropertyConfig } from "@highland/property-config";
import { localDate, publishedContent } from "../../lib/publishing/index.mjs";
import { buildRouteTable } from "../../lib/routes/index.mjs";
import { recheckItems } from "../../lib/rechecks/index.mjs";
import { applySelectedConfig } from "./lib/selectedEnv";

const defaultConfigPath = resolve(import.meta.dirname, "../../config/example-property-config.json");
if (process.env.NODE_ENV === "production" && !process.env.PROPERTY_CONFIG_PATH) {
  throw new Error("PROPERTY_CONFIG_PATH is required when NODE_ENV=production");
}
// The daily checks start scripts from other folders, so the path must not depend on this one.
if (process.env.PROPERTY_CONFIG_PATH) process.env.PROPERTY_CONFIG_PATH = resolve(process.env.PROPERTY_CONFIG_PATH);
const { config, content } = loadSelectedProperty(process.env.PROPERTY_CONFIG_PATH || defaultConfigPath);
applySelectedConfig(config);

const { configureAvailabilityFixture } = await import("./lib/availabilityFixture");
configureAvailabilityFixture(config.property.slug);
const contentNames = ["faqs", "knowledge", "blog", "neighborhoodGuides"] as const;
for (const name of contentNames) if (!Array.isArray(content[name])) throw new Error(`Content system is not live: ${name}`);

/** Held articles, and articles dated in the future, are not served. */
const liveContent = () => publishedContent(content, localDate(config.nap.timezone));
const { configureSiteRoutes } = await import("./lib/siteRoutes");
configureSiteRoutes(buildRouteTable({ config, content: liveContent() }));

const { default: app } = await import("./app");
const { reviewsRouter } = await import("./routes/reviews");
const { logger } = await import("./lib/logger");
app.get("/api/config/public", (_request, response) => response.json(publicPropertyConfig(config)));
app.use("/api", reviewsRouter(config.reviews));
app.get("/api/content/:system", (request, response) => {
  const system = request.params.system;
  if (!contentNames.includes(system as (typeof contentNames)[number])) return response.status(404).json({ error: "Unknown content system" });
  return response.json({ system, items: liveContent()[system] });
});

if (process.env.ENABLE_STARTUP_MONITORS === "1") {
  const [{ startRentedNoindexCheck }, { startLegacyRedirectCheck }, { startGtmTrackingCheck }] = await Promise.all([
    import("./lib/rentedCheck"), import("./lib/redirectCheck"), import("./lib/gtmCheck")
  ]);
  startRentedNoindexCheck();
  startLegacyRedirectCheck();
  startGtmTrackingCheck();
  logger.info("startup monitors enabled");
} else {
  logger.info("startup monitors disabled; set ENABLE_STARTUP_MONITORS=1 after deployment configuration");
}

const { mailRoute } = await import("./lib/runMode");
if (process.env.DATABASE_URL) {
  const { ensureSchema } = await import("./lib/schema");
  await ensureSchema().catch((err) => logger.error({ err }, "Database tables could not be prepared; booking and lead checks will not work"));
  // Retries every stored lead that has not been emailed. A held run has nothing to send to.
  if (mailRoute().kind !== "held") (await import("./lib/leadNotificationRetry")).startLeadNotificationRetry();
}
if (mailRoute().kind !== "held") (await import("./lib/recheckReminder")).configureRecheckReminder({ items: recheckItems({ config, content }), timeZone: config.nap.timezone });
if (mailRoute().kind === "held") logger.warn("Preview or test run: email, alerts and AppFolio writes are held");

// Apartments are read when someone visits, never on a timer.
const { prepareAvailability } = await import("./routes/availability");
prepareAvailability(logger);

const port = Number(process.env.PORT || 3001);
if (!Number.isInteger(port) || port < 1) throw new Error("PORT must be a positive integer");
app.listen(port, "0.0.0.0", () => logger.info({ port, propertySlug: config.property.slug }, "production route composition ready"));