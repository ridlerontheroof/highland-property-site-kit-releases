/** The picture shown when a page is shared: the chosen one, else the first gallery or floor plan image. */
export const shareImagePath = (config, content) => config.seo?.shareImage ?? content.gallery?.[0]?.src ?? content.floorPlans?.find((plan) => plan.image)?.image ?? null;

export const SAMPLE_SHARE_IMAGE = "/images/example-share.png";

/** Social sites do not show SVG, so a launch needs a photograph or other bitmap. */
export function shareImageErrors({ config, content }) {
  const image = shareImagePath(config, content);
  if (!image) return ["a launch needs a share image; set seo.shareImage"];
  if (/\.svgz?(?:[?#]|$)/i.test(image) || /^data:image\/svg/i.test(image)) return [`the share image ${image} is an SVG, which social sites do not show; set seo.shareImage to a JPEG or PNG`];
  const fictional = new URL(config.identity.canonicalOrigin).hostname.endsWith(".invalid");
  return !fictional && image === SAMPLE_SHARE_IMAGE ? [`the share image ${image} is the kit's sample`] : [];
}
