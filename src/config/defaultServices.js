import { DEFAULT_API_LIST, OPT_TRANS_SYSTEM_TTS } from "./api";

/** Installed settings keep their own list; these instances are only initial defaults. */
export function defaultServices(client = process.env.REACT_APP_CLIENT) {
  if (!["chrome", "edge", "firefox"].includes(client)) return DEFAULT_API_LIST;
  return DEFAULT_API_LIST.flatMap((api) => {
    return api.apiType === OPT_TRANS_SYSTEM_TTS
      ? [
          {
            ...api,
            isDisabled: false,
            sortOrder: 0,
            enabledCapabilities: ["speak"],
          },
        ]
      : [api];
  });
}
