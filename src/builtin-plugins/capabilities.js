import { getBuiltinServiceDefinition } from "./definitions";
import { OPT_TRANS_GEMINI } from "../config/apiConstants";
import { isGeminiInteractionsUrl } from "./thinkingCapabilities";

/** Shared model intersection for actual invocation and capability test choices. */
export function resolveBuiltinCapabilities(api) {
  const definition = getBuiltinServiceDefinition(api.apiType);
  if (!definition) return {};
  // Legacy user Hooks can receive nested request arguments. Never hand them
  // a reference to compiled descriptors shared with other service instances.
  let capabilities = JSON.parse(JSON.stringify(definition.capabilities));
  if (api.apiType === OPT_TRANS_GEMINI && isGeminiInteractionsUrl(api.url))
    delete capabilities.parseImage;
  return capabilities;
}
