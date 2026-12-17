import {
  assertPluginCompatibility,
  pluginCompatibilityFields,
} from "./compatibility";
import { createProviderRegistry } from "./registry";
import { SDK_VERSION, SUPPORTED_SDK_VERSIONS } from "./sdk/version";

// 包读取/实例创建（readProviderPackage/readProviderDirectory/
// createServiceInstance）用例已随插件体系删除；保留执行侧
// assertPluginCompatibility/registry 兼容性闸（registry.js 仍消费）。

test.each([1, 2])(
  "plugin API %i is preserved in compatibility fields",
  (apiVersion) => {
    expect(SDK_VERSION).toBe(2);
    expect(SUPPORTED_SDK_VERSIONS).toEqual([1, 2]);
    expect(pluginCompatibilityFields({ apiVersion })).toEqual({
      apiVersion,
    });
    expect(() => assertPluginCompatibility({ apiVersion })).not.toThrow();
  }
);

test.each([
  undefined,
  null,
  "1",
  "2",
  "3",
  0,
  -1,
  1.5,
  3,
  Number.MAX_SAFE_INTEGER + 1,
])(
  "invalid or unsupported API version %s rejects at execution",
  async (apiVersion) => {
    expect(() => assertPluginCompatibility({ apiVersion })).toThrow("API");
    const runner = jest.fn();
    const context = jest.fn();
    const registry = createProviderRegistry({
      resolveInstance: () => ({ provider: { apiVersion } }),
      createContext: context,
      runners: { script: runner },
    });
    await expect(
      registry.invoke("api", "chat", {
        messages: [{ role: "user", content: "hello" }],
      }).result
    ).rejects.toMatchObject({ code: "SDK_VERSION_UNSUPPORTED" });
    expect(context).not.toHaveBeenCalled();
    expect(runner).not.toHaveBeenCalled();
  }
);

test.each([{ manifestVersion: 1 }, { rulesVersion: 1 }])(
  "legacy version fields reject %j",
  (change) => {
    expect(() =>
      assertPluginCompatibility({ apiVersion: 1, ...change })
    ).toThrow("Legacy");
  }
);
