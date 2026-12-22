/** Optional motion (KP-38). Everything is off unless the property config turns it on. No animation library. */
export const MOTION_FEATURES = Object.freeze(["curtain", "magneticCta", "menuFromButton", "skeletons", "buttonProgress"]);

export function motionErrors(motion) {
  return Object.entries(motion ?? {}).flatMap(([key, value]) => {
    if (!MOTION_FEATURES.includes(key)) return [`motion.${key} is not a motion setting; use ${MOTION_FEATURES.join(", ")}`];
    return typeof value === "boolean" ? [] : [`motion.${key} must be true or false`];
  });
}

export const buildMotion = ({ config }) => Object.fromEntries(MOTION_FEATURES.map((key) => [key, config.motion?.[key] === true]));
