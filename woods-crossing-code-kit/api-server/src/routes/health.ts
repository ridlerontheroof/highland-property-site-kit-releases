import { Router, type IRouter } from "express";
import { HealthCheckResponse } from "@workspace/api-zod";
import { getBakedSeedHealth } from "./availability";
import { leadDeliveryHealth } from "../lib/leadDelivery";
import { mailRoute } from "../lib/runMode";

const router: IRouter = Router();

router.get("/healthz", async (_req, res) => {
  const data = HealthCheckResponse.parse({ status: "ok" });
  // Operational extra (not part of the generated schema): lets an uptime
  // monitor spot when the baked availability seed shipped with this instance
  // is past its max age — see availability.ts.
  // leadDelivery "attention" means a stored lead reached neither the leasing inbox nor AppFolio.
  // It never changes the status code, so a waiting lead cannot take the site down.
  res.json({ ...data, availabilitySeed: getBakedSeedHealth(), leadDelivery: await leadDeliveryHealth(), mail: mailRoute().kind });
});

export default router;
