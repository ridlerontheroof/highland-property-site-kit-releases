import { Router } from "express";
import { REVIEWS_CACHE_CONTROL, reviewsConfigResponse } from "../../../lib/google-reviews/index.mjs";

/**
 * GET /reviews/config tells the reviews page whether live Google reviews are
 * on, and gives it the browser key. That key is public by design and must be
 * restricted to the site's own domains in Google Cloud.
 */
export function reviewsRouter(reviews: { enabled: boolean } | undefined): Router {
  const router = Router();
  router.get("/reviews/config", (_req, res) => {
    res.set("Cache-Control", REVIEWS_CACHE_CONTROL);
    res.json(reviewsConfigResponse(reviews, process.env.GOOGLE_MAPS_BROWSER_KEY));
  });
  return router;
}
