/**
 * Every gallery photo is looked at for faces and license plates before it is
 * published (owner decision, 2026-12-27). An upgrade records the review of each
 * photo first and then sets `photoReviewRequired`, which stops a launch with a
 * photo that has no review.
 */
const RESULTS = ["clear", "blurred"];
const reviewed = (photo, today) => {
  const review = photo.facesAndPlates;
  return Boolean(review?.reviewedBy?.trim()) && RESULTS.includes(review.result) && /^\d{4}-\d{2}-\d{2}$/.test(review.reviewedOn ?? "") && !(today && review.reviewedOn > today);
};
const unreviewed = (content, today) => (content.gallery ?? []).filter((photo) => !reviewed(photo, today)).map((photo) => photo.src);

export function photoReviewErrors(content, today) {
  if (content.photoReviewRequired !== true) return [];
  return unreviewed(content, today).map((src) => `photo ${src} has no complete facesAndPlates review (reviewedBy, reviewedOn and result: ${RESULTS.join(" or ")})`);
}

export function photoReviewWarnings(content, today) {
  const missing = unreviewed(content, today);
  return missing.length && content.photoReviewRequired !== true
    ? [`${missing.length} of ${content.gallery.length} photos have no face and license plate review: ${missing.join(", ")}`] : [];
}
