import {
  applyTestPrompt,
  createTestInput,
  structuredTestSamples,
} from "./testInput";
import { PROVIDER_CAPABILITIES } from "./capabilities";
import { validateInput } from "./validation";

test.each(PROVIDER_CAPABILITIES)(
  "%s test form creates a valid production input",
  (capability) => {
    const store = {
      put: jest.fn(() => ({ assetId: "asset-1", mimeType: "test/data" })),
    };
    const text = structuredTestSamples[capability]
      ? JSON.stringify(structuredTestSamples[capability])
      : "hello";
    const input = createTestInput(capability, text, {}, store);
    expect(() => validateInput(capability, input)).not.toThrow();
    if (
      ["transcribe", "recognizeText", "parseImage", "analyzeLayout"].includes(
        capability
      )
    )
      expect(store.put).toHaveBeenCalledTimes(1);
  }
);

const {
  resolveApiPromptSettings,
  DEFAULT_SUMMARY_PROMPT,
  PROMPT_CATEGORY_SUMMARY,
} = require("../config/prompt");
const { withDefaultPromptInput } = require("./defaultPrompts");
const { buildTextTaskMessages } = require("./sdk/textTasks");
test.each(["translate", "dictionary"])(
  "%s test keeps absent templates absent and preserves explicit empties",
  (capability) => {
    const api = { provider: { implementation: { kind: "script" } } };
    const input = applyTestPrompt(capability, { text: "bank" }, api);
    expect(Object.hasOwn(input, "userPrompt")).toBe(false);
    expect(
      Object.hasOwn(
        input,
        capability === "translate" ? "systemPrompt" : "instructions"
      )
    ).toBe(false);
    const fields =
      capability === "translate"
        ? { nobatchPrompt: "", nobatchUserPrompt: null }
        : { dictPrompt: "", dictUserPrompt: null };
    expect(
      applyTestPrompt(capability, { text: "bank" }, { ...api, ...fields })
    ).toMatchObject({
      [capability === "translate" ? "systemPrompt" : "instructions"]: "",
      userPrompt: "",
    });
  }
);
test("native summary test explicitly selects a default and renders a usable request", () => {
  const api = resolveApiPromptSettings({ apiType: "OpenAI" });
  const input = applyTestPrompt(
    "summarize",
    createTestInput("summarize", "Transcript"),
    api
  );
  expect(input).toMatchObject({
    instructions: DEFAULT_SUMMARY_PROMPT.systemPrompt,
    userPrompt: DEFAULT_SUMMARY_PROMPT.userPrompt,
  });
  expect(
    buildTextTaskMessages("summarize", input).some((m) =>
      m.content.includes("Transcript")
    )
  ).toBe(true);
});
test("summary test follows the video scene then the built-in default, respecting custom empty templates", () => {
  const api = { provider: { implementation: { kind: "native" } } };
  const prompt = {
    slug: "scene",
    category: PROMPT_CATEGORY_SUMMARY,
    systemPrompt: "",
    userPrompt: "Scene {{transcript}}",
  };
  expect(
    applyTestPrompt("summarize", { text: "Transcript" }, api, {
      prompts: [prompt],
      subtitleSetting: { summaryPromptSlug: "scene" },
    })
  ).toMatchObject({ instructions: "", userPrompt: prompt.userPrompt });
  expect(
    applyTestPrompt("summarize", { text: "Transcript" }, api, {
      prompts: [{ ...prompt, userPrompt: "" }],
      subtitleSetting: { summaryPromptSlug: "scene" },
    })
  ).toMatchObject({ instructions: "", userPrompt: "" });
});

test("summary test respects the selected global default and falls back after an invalid selection", () => {
  const api = { provider: { implementation: { kind: "native" } } };
  expect(
    applyTestPrompt("summarize", { text: "Transcript" }, api, {
      subtitleSetting: { summaryPromptSlug: DEFAULT_SUMMARY_PROMPT.slug },
    })
  ).toMatchObject({
    instructions: DEFAULT_SUMMARY_PROMPT.systemPrompt,
    userPrompt: DEFAULT_SUMMARY_PROMPT.userPrompt,
  });
  expect(
    applyTestPrompt("summarize", { text: "Transcript" }, api, {
      subtitleSetting: { summaryPromptSlug: "missing" },
    })
  ).toMatchObject({
    instructions: DEFAULT_SUMMARY_PROMPT.systemPrompt,
    userPrompt: DEFAULT_SUMMARY_PROMPT.userPrompt,
  });
});
