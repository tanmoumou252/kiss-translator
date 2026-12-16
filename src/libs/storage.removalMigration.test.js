// 存储迁移验收测试（行为契约 C1）：撤销文件翻译/本地 AI/图片翻译/插件宿主/
// 版本更新检测后的存量设置自愈。期望值由契约推导，禁止抄录实现。
const originalClient = process.env.REACT_APP_CLIENT;
process.env.REACT_APP_CLIENT = "web";
afterAll(() => {
  if (originalClient === undefined) delete process.env.REACT_APP_CLIENT;
  else process.env.REACT_APP_CLIENT = originalClient;
});

jest.mock("@streamparser/json", () => ({ JSONParser: jest.fn() }));
jest.mock("webextension-polyfill", () => ({}));

const { migrateRemovedFeatureSettings } = require("./storage");

const buildLegacySetting = () => ({
  transApis: [
    { apiSlug: "LocalAI-OCR", apiType: "LocalAI" },
    { apiSlug: "m1", apiType: "OpenAI" },
    { apiSlug: "Plugin_ollama", apiType: "Plugin" },
  ],
  subtitleSetting: { asrApiSlug: "LocalAI-ASR" },
  tranboxSetting: { ttsApiSlug: "LocalAI-TTS" },
  imageTranslateSetting: {},
  checkUpdate: true,
  providerPlugins: {},
});

describe("migrateRemovedFeatureSettings (C1)", () => {
  test("exports a migration function", () => {
    expect(typeof migrateRemovedFeatureSettings).toBe("function");
  });

  test("filters removed instances and resets scene references", () => {
    const migrated = migrateRemovedFeatureSettings(buildLegacySetting());
    // ① LocalAI/Plugin 实例被滤除，保留服务逐字不动。
    expect(migrated.transApis).toEqual([
      { apiSlug: "m1", apiType: "OpenAI" },
    ]);
    // ② 指向被滤实例的场景引用重置。
    expect(migrated.subtitleSetting.asrApiSlug).toBe("-");
    expect(migrated.tranboxSetting.ttsApiSlug).toBe("");
    // ③ 顶层残留键被删除。
    expect("imageTranslateSetting" in migrated).toBe(false);
    expect("checkUpdate" in migrated).toBe(false);
    expect("providerPlugins" in migrated).toBe(false);
    expect("fileTranslateSetting" in migrated).toBe(false);
  });

  test("is idempotent", () => {
    const once = migrateRemovedFeatureSettings(buildLegacySetting());
    const twice = migrateRemovedFeatureSettings(once);
    expect(twice).toEqual(once);
  });

  test("does not delete instances with missing or non-string apiType", () => {
    const setting = {
      transApis: [
        { apiSlug: "custom1" },
        { apiSlug: 42, apiType: 7 },
      ],
    };
    const migrated = migrateRemovedFeatureSettings(setting);
    expect(migrated.transApis).toEqual(setting.transApis);
  });

  test("skips filtering when transApis is missing or not an array", () => {
    expect(() =>
      migrateRemovedFeatureSettings({ checkUpdate: true })
    ).not.toThrow();
    const noApis = migrateRemovedFeatureSettings({ checkUpdate: true });
    expect("checkUpdate" in noApis).toBe(false);
    const broken = migrateRemovedFeatureSettings({ transApis: "not-an-array" });
    expect(broken.transApis).toBe("not-an-array");
  });

  test("leaves scene slugs pointing at retained services untouched", () => {
    const migrated = migrateRemovedFeatureSettings({
      transApis: [{ apiSlug: "ms", apiType: "Microsoft" }],
      subtitleSetting: { asrApiSlug: "ms" },
      tranboxSetting: { ttsApiSlug: "SystemTTS" },
    });
    expect(migrated.subtitleSetting.asrApiSlug).toBe("ms");
    expect(migrated.tranboxSetting.ttsApiSlug).toBe("SystemTTS");
  });

  test("empty transApis array is a no-op filter", () => {
    const migrated = migrateRemovedFeatureSettings({ transApis: [] });
    expect(migrated.transApis).toEqual([]);
  });
});