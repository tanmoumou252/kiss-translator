import { serviceTimeoutMs } from "./timeout";
import { invokeScene } from "./sceneInvocation";
import { supportsServiceFeature } from "./features";

export async function invokeTextScene(
  api,
  capability,
  input,
  { signal, onText, nativeOptions } = {}
) {
  const streaming = Boolean(
    api.useStream !== false && supportsServiceFeature(api, "stream", capability)
  );
  const call = invokeScene(api, capability, input, {
    signal,
    nativeOptions,
    timeoutMs: serviceTimeoutMs(api),
    streaming: streaming ? "auto" : "disabled",
  });
  let failure;
  const result = call.result.catch((error) => {
    failure = error;
  });
  let text = "";
  try {
    for await (const event of call.events) {
      if (streaming && onText && event.type === "text.delta") {
        if (typeof event.text !== "string")
          throw new Error("Invalid text event.");
        text += event.text;
        onText(text);
      }
    }
    const final = await result;
    if (failure) throw failure;
    if (typeof final?.text !== "string")
      throw new Error("Invalid text result.");
    return final.text;
  } finally {
    call.cancel();
  }
}
