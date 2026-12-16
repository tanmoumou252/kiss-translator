import { OPT_TRANS_BUILTINAI } from "./api";
import {
  availableApiForScene,
  enabledApiCapabilities,
  isApiAvailableFor,
  normalizeApiCapabilities,
  supportedApiCapabilities,
  supportsApiCapability,
} from "./serviceSelection";
import { createBuiltinInstance } from "../builtin-plugins";

test.each([
  ["chrome", true],
  ["edge", true],
  ["firefox", true],
  ["web", false],
  ["userscript", false],
  ["", false],
  [undefined, false],
])(
  "client %p never makes external instances available",
  (client) => {
    const previous = process.env.REACT_APP_CLIENT;
    try {
      if (client === undefined) delete process.env.REACT_APP_CLIENT;
      else process.env.REACT_APP_CLIENT = client;
      jest.isolateModules(() => {
        const { isApiAvailableFor } = require("./serviceSelection");
        const external = {
          provider: {
            apiVersion: 1,
            implementation: { kind: "script" },
            capabilities: { translate: {} },
          },
        };
        // 外部插件执行面已删除：非 native 实例在任何客户端均不可用。
        expect(isApiAvailableFor(external, "translate")).toBe(false);
      });
    } finally {
      if (previous === undefined) delete process.env.REACT_APP_CLIENT;
      else process.env.REACT_APP_CLIENT = previous;
    }
  }
);

test("native snapshots restrict scene features while preserving legacy tags", () => {
  const api = createBuiltinInstance("OpenAI", "native", "Native");
  api.enabledCapabilities = ["translate", "summarize"];
  expect(isApiAvailableFor(api, "translate")).toBe(true);
  expect(
    isApiAvailableFor(api, "summarize", { requirements: { stream: true } })
  ).toBe(false);
  delete api.provider.capabilities.translate;
  expect(isApiAvailableFor(api, "translate")).toBe(false);
  expect(supportsApiCapability(api, "translate")).toBe(false);
  api.provider.apiVersion = "unsupported";
  expect(isApiAvailableFor(api, "summarize")).toBe(false);
});

test("system playback uses speak and malformed implementation is unavailable", () => {
  const api = createBuiltinInstance("SystemTTS", "speech", "Speech");
  expect(supportsApiCapability(api, "speak")).toBe(true);
  expect(supportsApiCapability(api, "synthesizeSpeech")).toBe(false);
  delete api.provider.implementation;
  expect(isApiAvailableFor(api, "synthesizeSpeech")).toBe(false);
});

test("Gemini Interactions does not advertise image recognition through a native snapshot", () => {
  const api = createBuiltinInstance("Gemini", "vision", "Vision");
  api.enabledCapabilities = ["recognizeText"];
  api.url = "https://generativelanguage.googleapis.com/v1beta/interactions";
  expect(isApiAvailableFor(api, "recognizeText")).toBe(false);
});

test("single selection ignores leftover fallback lists and never chooses another service", () => {
  const first = createBuiltinInstance("Microsoft", "first", "First");
  const second = createBuiltinInstance("Microsoft", "second", "Second");
  const scene = { apiSlug: "first", apiSlugs: ["second"] };
  expect(availableApiForScene(scene, [first, second])).toBe(first);
  expect(
    availableApiForScene(scene, [{ ...first, isDisabled: true }, second])
  ).toBeUndefined();
  expect(
    availableApiForScene({ apiSlug: "missing", apiSlugs: ["second"] }, [second])
  ).toBeUndefined();
  expect(
    availableApiForScene({ apiSlugs: ["second"] }, [second])
  ).toBeUndefined();
});

test("built-in AI is classified separately from network adapters", () => {
  expect(
    normalizeApiCapabilities({ apiType: OPT_TRANS_BUILTINAI }).sourceType
  ).toBe("builtin");
  expect(normalizeApiCapabilities({ apiType: "Microsoft" }).sourceType).toBe(
    "network"
  );
});

test("unimplemented capabilities and absent local models cannot be selected", () => {
  const apis = [
    {
      apiSlug: "local",
      sourceType: "local",
      modelRef: "m",
      enabledCapabilities: ["translate"],
    },
    {
      apiSlug: "recognizeText",
      sourceType: "network",
      apiType: "OpenAI",
      enabledCapabilities: ["recognizeText"],
    },
    {
      apiSlug: "network",
      sourceType: "network",
      apiType: "OpenAI",
      enabledCapabilities: ["translate"],
    },
  ];
  expect(
    availableApiForScene({ apiSlug: "network" }, apis, "translate")?.apiSlug
  ).toEqual("network");
});

test("does not silently repair invalid enabled selections during a read", () => {
  const normalized = normalizeApiCapabilities({
    apiType: "OpenAI",
    enabledCapabilities: [
      "translate",
      "recognizeText",
      "recognizeText",
      "invalid_cap",
    ],
  });
  expect(normalized.enabledCapabilities).toEqual([
    "translate",
    "recognizeText",
    "recognizeText",
    "invalid_cap",
  ]);
});

test("preserves enabled settings and verifies summary availability across builtin and network", () => {
  const normalized = normalizeApiCapabilities({
    apiType: "OpenAI",
    enabledCapabilities: ["translate", "summarize", "invalid_cap"],
  });
  expect(normalized.enabledCapabilities).toEqual([
    "translate",
    "summarize",
    "invalid_cap",
  ]);

  const apis = [
    {
      apiSlug: "builtin",
      sourceType: "builtin",
      apiType: OPT_TRANS_BUILTINAI,
      enabledCapabilities: ["translate", "summarize"],
    },
    {
      apiSlug: "gpt4",
      sourceType: "network",
      apiType: "OpenAI",
      enabledCapabilities: ["translate", "summarize"],
    },
  ];

  // 1. 网络 AI 接口可用
  expect(isApiAvailableFor(apis[1], "summarize")).toBe(true);

  // 2. BuiltinAI: 依赖 globalThis.ai.summarizer
  const originalAi = globalThis.ai;
  try {
    globalThis.ai = { summarizer: {} };
    expect(isApiAvailableFor(apis[0], "summarize")).toBe(true);

    delete globalThis.ai;
    expect(isApiAvailableFor(apis[0], "summarize")).toBe(false);
  } finally {
    if (originalAi !== undefined) {
      globalThis.ai = originalAi;
    } else {
      delete globalThis.ai;
    }
  }
});

test("preserves enabled settings and verifies availableApiForScene", () => {
  const normalized = normalizeApiCapabilities({
    apiType: "OpenAI",
    enabledCapabilities: ["analyzeLayout", "invalid_cap"],
  });
  expect(normalized.enabledCapabilities).toEqual([
    "analyzeLayout",
    "invalid_cap",
  ]);

  // 外部插件实例已随删除面不可用：场景可用性经 native 内置实例验证。
  const nativeApi = createBuiltinInstance("OpenAI", "native", "Native");
  const speakOnly = createBuiltinInstance("SystemTTS", "speech", "Speech");
  const apis = [nativeApi, speakOnly];
  const scene = { apiSlug: "native", apiSlugs: ["native"] };

  const available = availableApiForScene(
    scene,
    apis,
    "translate",
    {},
    "apiSlug"
  );
  expect(available?.apiSlug).toBe("native");

  const unavailable = availableApiForScene(
    { ...scene, apiSlug: "speech" },
    apis,
    "translate",
    {},
    "apiSlug"
  );
  expect(unavailable).toBeUndefined();
});
