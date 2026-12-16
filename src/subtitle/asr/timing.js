import { asrMaxDurationSeconds } from "../../providers/asrLimits";
import { supportedApiFeature } from "../../config/serviceSelection";

export function declaredAsrTimestampSupport(service) {
  return supportedApiFeature(service, "transcribe")?.timestamps;
}

export function asrSupportsTimestamps(service) {
  if (service.asrTimestampSupport === "supported") return true;
  if (service.asrTimestampSupport === "unsupported") return false;
  return declaredAsrTimestampSupport(service) === true;
}

export function asrChunkDurationSeconds(service, downgraded = false) {
  const duration = asrMaxDurationSeconds(service.asrMaxDurationSeconds);
  return !downgraded && asrSupportsTimestamps(service)
    ? duration
    : Math.min(10, duration);
}

export function asrSegmentCues(segments, timingSource = "asr") {
  return segments
    .filter((segment) => segment.text.trim())
    .map((segment) => ({
      start: segment.start * 1000,
      end: segment.end * 1000,
      text: segment.text,
      translation: "",
      timingSource,
    }));
}
