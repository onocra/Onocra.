import { adminSessionFor, ORIGIN } from "../_lib/content-analytics.js";
import { inspectSocialMedia } from "../_lib/social-media-readiness.js";
import { makeEventMonitorHandler } from "../_lib/social-media-event-monitor.js";

export const onRequest = makeEventMonitorHandler({
  origin: ORIGIN,
  sessionFor: adminSessionFor,
  inspectReadiness: inspectSocialMedia,
});
