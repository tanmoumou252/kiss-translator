import { defaultServices } from "./defaultServices";
import { DEFAULT_API_LIST } from "./api";

// 本地 AI 预设实例已随删除面移除：扩展端仅 SystemTTS 特化，服务数与模板一致。
test.each(["chrome", "edge", "firefox"])(
  "%s installs the default catalog with SystemTTS enabled",
  (client) => {
    const services = defaultServices(client);
    expect(services).toHaveLength(DEFAULT_API_LIST.length);
    expect(new Set(services.map((api) => api.apiSlug)).size).toBe(
      DEFAULT_API_LIST.length
    );
    expect(services.filter((api) => !api.isDisabled)).toHaveLength(5);
    expect(services.some((api) => api.apiType === "LocalAI")).toBe(false);
    expect(services.find((api) => api.apiType === "SystemTTS")).toMatchObject({
      isDisabled: false,
      enabledCapabilities: ["speak"],
    });
  }
);

test.each(["web", "userscript", "safari", "thunderbird"])(
  "%s retains the original defaults",
  (client) => {
    expect(defaultServices(client)).toBe(DEFAULT_API_LIST);
  }
);
