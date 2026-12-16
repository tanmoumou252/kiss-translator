import { hasPromptPair, resolvePromptPair } from "./template";
import { buildMessages, TRANSLATION_PROTOCOL_PROMPTS } from "./translation";
import { buildTextTaskMessages } from "./textTasks";
import { withDefaultPromptInput } from "../defaultPrompts";
import { resolveApiPromptSettings } from "../../config/prompt";

const blanks = [undefined, null, "", " \n\t"];
const preset = {
  id: "default",
  systemPrompt: "Plugin rules",
  userPrompt: "{{text}}",
  protocol: "text",
};
const plugin = {
  implementation: { kind: "script" },
  capabilities: {
    translate: { outputModes: ["text"] },
    dictionary: { outputModes: ["text"] },
  },
  source: { pluginId: "test", serviceId: "chat" },
  defaultPrompts: { nobatch: [preset], dictionary: [preset] },
};
const input = {
  items: [{ id: "a", text: "literal {{tone}} $$ $&" }],
  sourceLanguage: "en",
  targetLanguage: "zh",
};

test.each(blanks)("raw empty pair falls back (%p)", (system) => {
  for (const user of blanks) {
    expect(hasPromptPair(system, user)).toBe(false);
    expect(resolvePromptPair(system, user, preset)).toMatchObject(presetPair());
    for (const protocol of ["text", "json", "line", "xml"]) {
      const options = {
        ...input,
        outputProtocol: protocol,
        translationMode: protocol === "text" ? "single" : "batch",
      };
      expect(
        buildMessages({ ...options, systemPrompt: system, userPrompt: user })
      ).toEqual(
        buildMessages({ ...options, ...TRANSLATION_PROTOCOL_PROMPTS[protocol] })
      );
    }
    for (const task of ["dictionary", "summarize"]) {
      expect(
        buildTextTaskMessages(task, {
          text: "Source",
          language: "zh",
          instructions: system,
          userPrompt: user,
        })
      ).toEqual(
        buildTextTaskMessages(task, { text: "Source", language: "zh" })
      );
    }
  }
});
function presetPair() {
  return { systemPrompt: preset.systemPrompt, userPrompt: preset.userPrompt };
}

test.each([
  ["Custom {{text}}", ""],
  ["", "Custom {{text}}"],
  ["Fixed", "Input"],
])(
  "nonempty custom pair remains complete (%s, %s)",
  (systemPrompt, userPrompt) => {
    expect(resolvePromptPair(systemPrompt, userPrompt, preset)).toEqual({
      systemPrompt,
      userPrompt,
    });
    const selected = withDefaultPromptInput({ provider: plugin }, "translate", {
      ...input,
      systemPrompt,
      userPrompt,
    });
    expect(selected).toMatchObject({ systemPrompt, userPrompt });
  }
);

test("rendered blank custom input errors without fallback", () => {
  expect(() =>
    buildMessages({ ...input, systemPrompt: "{{context}}" })
  ).toThrow();
  for (const task of ["dictionary", "summarize"])
    expect(() =>
      buildTextTaskMessages(task, {
        text: "Source",
        instructions: "{{context}}",
      })
    ).toThrow();
});

test.each(["line", "xml", "json"])(
  "native fallback matches %s without a preset reference",
  (batchProtocol) => {
    const api = { apiType: "OpenAI", batchProtocol, useBatchFetch: true };
    const resolved = resolveApiPromptSettings(api);
    expect(resolved.batchProtocol).toBe(batchProtocol);
    expect(resolved.batchUserPrompt).toContain("{{segments}}");
  }
);

