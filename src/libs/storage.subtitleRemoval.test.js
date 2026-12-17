// 存储迁移验收测试（行为契约 C1）：移除字幕翻译板块（V7）后的存量设置自愈
// 与缓存全清。期望值由契约推导，禁止抄录实现。触发空间矩阵 7 行全覆盖 +
// 幂等 + 保留面不沾（BuiltinAI 翻译链 / tranboxSetting / 无关顶层键）。
const originalClient = process.env.REACT_APP_CLIENT;
process.env.REACT_APP_CLIENT = "web";
afterAll(() => {
  if (originalClient === undefined) delete process.env.REACT_APP_CLIENT;
  else process.env.REACT_APP_CLIENT = originalClient;
});

jest.mock("@streamparser/json", () => ({ JSONParser: jest.fn() }));
jest.mock("webextension-polyfill", () => ({}));

const {
  migrateSubtitleRemoval,
  purgeSubtitleCaches,
  normalizeStoredSetting,
} = require("./storage");
const { CURRENT_SETTINGS_VERSION } = require("../config/prompt");
const { APP_LCNAME } = require("../config/app");
const { CACHE_NAME } = require("../config/storage");

// CacheStorage 契约 C1（E1 返工修正）：真实条目位于命名缓存 CACHE_NAME 内且键
// 携带 ?query 后缀（libs/cache.js caches.open(CACHE_NAME)；HEAD apis/index.js
// cacheInput 形态）；只删字幕/上下文两键族，严禁误伤网页翻译缓存（/translate）。
const SUBTITLE_CACHE_URL = `https://${APP_LCNAME}/subtitle`;
const CONTEXT_CACHE_URL = `https://${APP_LCNAME}/context`;
const TRAN_CACHE_URL = `https://${APP_LCNAME}/translate`;

const buildLegacySetting = () => ({
  version: 6,
  transApis: [
    {
      apiSlug: "ms",
      apiType: "Microsoft",
      subtitlePromptSlug: "subtitle-segmentation",
      subtitlePrompt: "legacy inline prompt",
      subtitlePromptId: "prompt_legacy",
    },
    { apiSlug: "builtin", apiType: "BuiltinAI" },
  ],
  subtitleSetting: {
    enabled: true,
    segPromptMode: "global",
    segPromptId: "p1",
  },
  tranboxSetting: { ttsApiSlug: "" },
  prompts: [
    { slug: "custom-sub", category: "subtitle prompt" },
    { slug: "custom-sum", category: "summary prompt" },
    { slug: "custom-user", category: "user prompt" },
  ],
});

describe("migrateSubtitleRemoval (C1 · V7)", () => {
  test("exports the V7 migration and cache purge functions", () => {
    expect(typeof migrateSubtitleRemoval).toBe("function");
    expect(typeof purgeSubtitleCaches).toBe("function");
  });

  test("matrix row 1: drops subtitleSetting wholesale and stamps current version", () => {
    const migrated = migrateSubtitleRemoval(buildLegacySetting());
    expect("subtitleSetting" in migrated).toBe(false);
    expect(migrated.version).toBe(CURRENT_SETTINGS_VERSION);
    expect(migrated.version).toBeGreaterThanOrEqual(7);
  });

  test("matrix row 2: missing subtitleSetting is a pure no-op", () => {
    const clean = {
      version: 6,
      transApis: [{ apiSlug: "m1", apiType: "OpenAI" }],
      tranboxSetting: { ttsApiSlug: "" },
    };
    expect(migrateSubtitleRemoval(clean)).toEqual(clean);
  });

  test("matrix row 3: garbage-typed subtitleSetting is removed by key gate, idempotent", () => {
    for (const junk of [42, "x", null, true]) {
      const migrated = migrateSubtitleRemoval({
        version: 6,
        subtitleSetting: junk,
      });
      expect("subtitleSetting" in migrated).toBe(false);
      expect(migrateSubtitleRemoval(migrated)).toEqual(migrated);
    }
  });

  test("matrix row 4: strips per-API subtitle prompt references with a type gate", () => {
    const migrated = migrateSubtitleRemoval(buildLegacySetting());
    expect(migrated.transApis[0]).toEqual({
      apiSlug: "ms",
      apiType: "Microsoft",
    });
    // 保留实例（BuiltinAI 翻译链）逐字不动。
    expect(migrated.transApis[1]).toEqual({
      apiSlug: "builtin",
      apiType: "BuiltinAI",
    });
    // transApis 非数组时跳过实例级清理（类型门，仿 V6 模式）。
    const broken = migrateSubtitleRemoval({ transApis: "not-an-array" });
    expect(broken.transApis).toBe("not-an-array");
  });

  test("matrix row 5: removes subtitle/summary category prompts, keeps others", () => {
    const migrated = migrateSubtitleRemoval(buildLegacySetting());
    expect(migrated.prompts).toEqual([
      { slug: "custom-user", category: "user prompt" },
    ]);
    // prompts 非数组时跳过（类型门）。
    const broken = migrateSubtitleRemoval({ prompts: "not-an-array" });
    expect(broken.prompts).toBe("not-an-array");
  });

  test("matrix row 6: legacy subtitle prompt id references are cleaned", () => {
    const migrated = migrateSubtitleRemoval(buildLegacySetting());
    expect(migrated.transApis[0]).not.toHaveProperty("subtitlePromptId");
    // segPromptId 寄居 subtitleSetting 内，随整键删除消失（行 1 语义）。
    expect("subtitleSetting" in migrated).toBe(false);
  });

  test("matrix row 7: residue at version >= V7 is still removed (no version gate)", () => {
    const migrated = migrateSubtitleRemoval({
      version: 7,
      subtitleSetting: { enabled: true },
    });
    expect("subtitleSetting" in migrated).toBe(false);
  });

  test("is idempotent end to end", () => {
    const once = migrateSubtitleRemoval(buildLegacySetting());
    const twice = migrateSubtitleRemoval(once);
    expect(twice).toEqual(once);
  });

  test("retained surfaces are untouched (tranbox, unrelated top-level keys)", () => {
    const migrated = migrateSubtitleRemoval({
      version: 6,
      tranboxSetting: { ttsApiSlug: "SystemTTS", aiDictApiSlug: "d1" },
      darkMode: "dark",
      subtitleSetting: { enabled: true },
    });
    expect(migrated.tranboxSetting).toEqual({
      ttsApiSlug: "SystemTTS",
      aiDictApiSlug: "d1",
    });
    expect(migrated.darkMode).toBe("dark");
  });

  test("read entry (normalizeStoredSetting) drops residual subtitleSetting", () => {
    const normalized = normalizeStoredSetting({
      version: CURRENT_SETTINGS_VERSION,
      subtitleSetting: { enabled: true },
    });
    expect("subtitleSetting" in normalized).toBe(false);
  });
});

describe("purgeSubtitleCaches (C1 · 缓存全清)", () => {
  const originalIndexedDB = global.indexedDB;
  const originalCaches = global.caches;

  afterEach(() => {
    if (originalIndexedDB === undefined) delete global.indexedDB;
    else global.indexedDB = originalIndexedDB;
    if (originalCaches === undefined) delete global.caches;
    else global.caches = originalCaches;
  });

  test("removes ASR language preferences from localStorage, keeps unrelated keys", async () => {
    localStorage.setItem("kiss-youtube-asr-languages", "en");
    localStorage.setItem("kiss-youtube-asr-translation-languages", "zh");
    localStorage.setItem("kiss-unrelated-key", "keep");
    await purgeSubtitleCaches();
    expect(localStorage.getItem("kiss-youtube-asr-languages")).toBeNull();
    expect(
      localStorage.getItem("kiss-youtube-asr-translation-languages")
    ).toBeNull();
    expect(localStorage.getItem("kiss-unrelated-key")).toBe("keep");
  });

  test("deletes the two subtitle IndexedDB databases by exact name", async () => {
    const deleteDatabase = jest.fn(() => ({ onblocked: null }));
    global.indexedDB = { deleteDatabase };
    await purgeSubtitleCaches();
    const names = deleteDatabase.mock.calls.map(([name]) => name);
    expect(names).toContain("kiss-youtube-captions");
    expect(names).toContain("kiss-youtube-asr");
  });

  test("deletes subtitle/context entries in the named cache, never translate", async () => {
    const subtitleKey = `${SUBTITLE_CACHE_URL}?apiSlug=ms&segVer=4`;
    const contextKey = `${CONTEXT_CACHE_URL}?videoId=vid_1`;
    const translateKey = `${TRAN_CACHE_URL}?apiSlug=openai`;
    const namedDel = jest.fn(async () => true);
    const open = jest.fn(async () => ({
      keys: async () => [subtitleKey, contextKey, translateKey],
      delete: namedDel,
    }));
    // 顶层默认缓存无真实条目（E1 反例锁：裸键顶层删除对命名缓存条目无效）。
    const topDel = jest.fn(async () => true);
    global.caches = { open, delete: topDel };
    await purgeSubtitleCaches();
    expect(open).toHaveBeenCalledWith(CACHE_NAME);
    const deleted = namedDel.mock.calls.map(([request]) => request);
    expect(deleted).toContain(subtitleKey);
    expect(deleted).toContain(contextKey);
    expect(deleted).not.toContain(translateKey);
    expect(topDel).not.toHaveBeenCalled();
  });

  test("is idempotent and safe when cache APIs are absent", async () => {
    delete global.indexedDB;
    delete global.caches;
    // 存在性守卫：API 缺失时静默跳过，重复触发无害。
    await purgeSubtitleCaches();
    await purgeSubtitleCaches();
  });
});
