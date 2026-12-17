import { serviceInvocationOptions } from "./timeout";
import { invokeService } from "./serviceRuntime";
import { invokeBridgedService } from "./bridgeInvocation";

/** Compiled native dispatch; external instances reach SERVICE_UNAVAILABLE via the bridge. */
export function invokeScene(api, capability, input, options = {}) {
  options = serviceInvocationOptions(api, options);
  if (!api.provider || api.provider.implementation?.kind === "native")
    return invokeService(api, capability, input, options);
  return invokeBridgedService(api.apiSlug, capability, input, options);
}
