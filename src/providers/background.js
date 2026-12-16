import { serviceInvocationOptions } from "./timeout";
import browser from "webextension-polyfill";
import { getSettingWithDefault } from "../libs/storage";
import { PROVIDER_PORT } from "./bridge";
import { STOKEY_SETTING } from "../config/storage";
import { availableServiceIds } from "./lifecycle";
import { OPT_TRANS_SYSTEM_TTS } from "../config/apiConstants";
import { serveProviderPort } from "./host";
import { invokeBackgroundSpeech } from "../builtin-plugins/speech-runtime";

export function installProviderRelay() {
  const active = new Map();
  // A saved disable/delete applies to all pages, including tasks already executing
  // in the background relay. Ordinary edits preserve the in-flight instance snapshot.
  browser.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    const available = changes[STOKEY_SETTING]
      ? availableServiceIds(changes[STOKEY_SETTING].newValue)
      : null;
    for (const [client, { serviceId, cancel }] of active) {
      if (!available || available.has(serviceId)) continue;
      try {
        client.postMessage({
          type: "error",
          error: {
            code: "SERVICE_UNAVAILABLE",
            message: "Service was disabled or deleted.",
          },
        });
      } catch {
        // The client may already have closed between storage notification and delivery.
      } finally {
        cancel();
      }
    }
  });
  browser.runtime.onConnect.addListener((client) => {
    if (client.name !== PROVIDER_PORT) return;
    let disconnected = false;
    let started = false;
    let cancelLocal;
    const cleanup = () => {
      if (disconnected) return;
      disconnected = true;
      active.delete(client);
      cancelLocal?.();
    };
    client.onDisconnect.addListener(cleanup);
    client.onMessage.addListener(async (message) => {
      if (message.type === "ping") {
        if (!disconnected) client.postMessage({ type: "pong" });
        return;
      }
      if (message.type !== "start" || started) return;
      started = true;
      try {
        const setting = await getSettingWithDefault();
        const instance = setting.transApis.find(
          (api) => api.apiSlug === message.serviceId && !api.isDisabled
        );
        if (disconnected) return;
        const systemSpeech =
          instance?.apiType === OPT_TRANS_SYSTEM_TTS &&
          (!instance.provider ||
            instance.provider.implementation.kind === "native");
        const trustedNative = systemSpeech;
        if (
          !trustedNative &&
          (!instance?.provider ||
            instance.provider.implementation.kind === "native")
        )
          throw new Error("Plugin service is unavailable.");
        if (disconnected) return;
        active.set(client, {
          serviceId: instance.apiSlug,
          cancel: () => {
            // Calling disconnect does not emit onDisconnect on this same end.
            // Explicitly release the lease and cancel a same-context native call.
            cleanup();
            client.disconnect();
          },
        });
        const start = {
          ...message,
          instance,
          options: serviceInvocationOptions(instance, message.options),
        };
        if (systemSpeech) {
          // MV3 has no document for Webpack's DOM chunk loader. Keep this small
          // compiled path static; user-script execution remains in its own host.
          if (!disconnected)
            cancelLocal = serveProviderPort(
              client,
              start,
              invokeBackgroundSpeech
            );
          return;
        }
        // 外部插件执行器已随插件体系删除：非 SystemTTS 端口不可用。
        throw Object.assign(new Error("Plugin service is unavailable."), {
          code: "SERVICE_UNAVAILABLE",
        });
      } catch (error) {
        active.delete(client);
        if (!disconnected)
          client.postMessage({
            type: "error",
            error: {
              code: error.code || "PROVIDER_ERROR",
              message: error.message,
            },
          });
      }
    });
  });
}
