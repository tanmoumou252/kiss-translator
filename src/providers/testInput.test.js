import {
  applyTestPrompt,
  createTestInput,
  structuredTestSamples,
} from "./testInput";
import { PROVIDER_CAPABILITIES } from "./capabilities";
import { validateInput } from "./validation";

// transcribe 的输入/结果校验分支已随字幕波策展移除（zombie 能力：枚举保留
// 供 AsrDurationSetting 门控，无生产校验面），不参与生产输入表单校验遍历。
test.each(
  PROVIDER_CAPABILITIES.filter((capability) => capability !== "transcribe")
)("%s test form creates a valid production input", (capability) => {
  const store = {
    put: jest.fn(() => ({ assetId: "asset-1", mimeType: "test/data" })),
  };
  const text = structuredTestSamples[capability]
    ? JSON.stringify(structuredTestSamples[capability])
    : "hello";
  const input = createTestInput(capability, text, {}, store);
  expect(() => validateInput(capability, input)).not.toThrow();
  if (["recognizeText", "parseImage", "analyzeLayout"].includes(capability))
    expect(store.put).toHaveBeenCalledTimes(1);
});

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
