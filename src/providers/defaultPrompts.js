import { hasPromptPair } from "./sdk/template";
import { TRANSLATION_PROTOCOL_PROMPTS } from "./sdk/translation";
import textTaskDefaults from "./sdk/defaultTextTaskPrompts.json";

export const defaultPromptCapabilities = Object.freeze({
  batch: "translate",
  nobatch: "translate",
  dictionary: "dictionary",
  subtitle: "segmentSubtitle",
  vlm: "parseImage",
  summary: "summarize",
  detectLanguage: "detectLanguage",
  suggest: "suggest",
  evaluate: "evaluate",
  recognizeText: "recognizeText",
  analyzeLayout: "analyzeLayout",
});

export const promptSlugFields = Object.freeze({
  batch: "batchPromptSlug",
  nobatch: "nobatchPromptSlug",
  dictionary: "dictPromptSlug",
  subtitle: "subtitlePromptSlug",
  vlm: "vlmPromptSlug",
  summary: "summaryPromptSlug",
  detectLanguage: "detectLanguagePromptSlug",
  suggest: "suggestPromptSlug",
  evaluate: "evaluatePromptSlug",
  recognizeText: "recognizeTextPromptSlug",
  analyzeLayout: "analyzeLayoutPromptSlug",
});

/**
 * 外部插件提示词函数（pluginPromptSlug/isPluginPromptSlug/getPluginPromptOptions/
 * selectedPluginPrompt/validateDefaultPrompts）已随插件体系删除；withDefaultPromptInput
 * 保留为协议默认模板解析（外部插件非 native 实例已不存在）。
 */

/** Nonblank task/scene pairs win; blank pairs select complete defaults. */
export function withDefaultPromptInput(instance, capability, input) {
  if (instance.provider?.implementation?.kind === "native") return input;
  const slot =
    capability === "translate"
      ? (
          input?.translationMode
            ? input.translationMode === "batch"
            : instance.useBatchFetch
        )
        ? "batch"
        : "nobatch"
      : {
          dictionary: "dictionary",
          segmentSubtitle: "subtitle",
          parseImage: "vlm",
          summarize: "summary",
          detectLanguage: "detectLanguage",
          suggest: "suggest",
          evaluate: "evaluate",
          recognizeText: "recognizeText",
          analyzeLayout: "analyzeLayout",
        }[capability];
  if (!input || typeof input !== "object") return input;
  const protocol =
    input.outputProtocol ||
    (input.translationMode === "single"
      ? "text"
      : input.translationMode === "batch" || instance.useBatchFetch
        ? instance.batchProtocol || "json"
        : instance.useBatchFetch === false
          ? "text"
          : "json");
  const prompt =
    capability === "translate"
      ? { ...TRANSLATION_PROTOCOL_PROMPTS[protocol], protocol }
      : ["dictionary", "summarize"].includes(capability)
        ? textTaskDefaults[capability]
        : undefined;
  if (!prompt) return input;
  const systemKey =
    capability === "translate" ? "systemPrompt" : "instructions";
  const custom = hasPromptPair(input[systemKey], input.userPrompt);
  if (capability === "translate")
    return {
      ...input,
      ...(input.outputProtocol === undefined && {
        outputProtocol: prompt.protocol || (slot === "batch" ? "json" : "text"),
      }),
      systemPrompt: custom
        ? (input.systemPrompt ?? "")
        : (prompt.systemPrompt ?? ""),
      userPrompt: custom ? (input.userPrompt ?? "") : (prompt.userPrompt ?? ""),
    };
  if (["parseImage", "recognizeText", "analyzeLayout"].includes(capability))
    return {
      ...input,
      ...(capability === "parseImage" && {
        protocol:
          input.protocol ??
          (input.prompt === undefined ? prompt.protocol : undefined),
      }),
      prompt:
        input.prompt ??
        [prompt.systemPrompt, prompt.userPrompt].filter(Boolean).join("\n\n"),
    };
  if (["dictionary", "summarize"].includes(capability))
    return {
      ...input,
      instructions: custom
        ? (input.instructions ?? "")
        : (prompt.systemPrompt ?? ""),
      userPrompt: custom ? (input.userPrompt ?? "") : (prompt.userPrompt ?? ""),
    };
  return {
    ...input,
    instructions: input.instructions ?? prompt.systemPrompt,
    ...(capability === "suggest" && {
      userPrompt: input.userPrompt ?? prompt.userPrompt,
    }),
  };
}

/** The selected template owns both the request encoding and response parser. */
export function translationOptions(api) {
  const batch = Boolean(api.useBatchFetch);
  return {
    translationMode: batch ? "batch" : "single",
    outputProtocol:
      api.outputProtocol ||
      (batch ? api.batchProtocol : undefined) ||
      (batch ? "json" : "text"),
  };
}