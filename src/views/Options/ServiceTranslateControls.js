import {
  isApiConfigured,
  supportsApiCapability,
} from "../../config/serviceSelection";
import { useEffect, useRef } from "react";
import { supportsServiceFeature } from "../../providers/features";
import {
  PROMPT_CATEGORY_BATCH_SYSTEM,
  PROMPT_CATEGORY_USER,
  PROMPT_CATEGORY_SUBTITLE,
  PROMPT_CATEGORY_VLM,
  getVlmPromptOptions,
  resolveVlmPromptSlug,
  getPromptDisplayName,
} from "../../config";
import { SettingsSelect } from "./SettingsCard";

// 由 views/FileTranslate/ 迁移而来的共享选择控件（步骤 2）：
// 划词/字幕/Tranbox 等保留页面经 views/Options/ 包装器消费。
export function ServiceSelectControl({
  i18n,
  scene,
  apis = [],
  label,
  onChange,
  fullWidth = false,
  hiddenLabel,
  multiple = false,
  ...rest
}) {
  const selected = multiple ? scene.apiSlugs || [] : scene.apiSlug || "";
  const services = apis.filter(
    (api) =>
      api.apiSlug === "*" ||
      (isApiConfigured(api) && supportsApiCapability(api, "translate"))
  );
  const options = services.map((api) => ({
    value: api.apiSlug,
    label:
      api.translationAvailable === false
        ? `${api.apiName || api.apiSlug} (${i18n("api_unavailable_here", "unavailable here")})`
        : api.apiName || api.apiSlug,
  }));
  for (const slug of multiple ? selected : selected ? [selected] : []) {
    if (!options.some((option) => option.value === slug))
      options.push({
        value: slug,
        label: `${slug} (${i18n("api_unavailable_here", "unavailable here")})`,
      });
  }
  return (
    <SettingsSelect
      name={multiple ? "apiSlugs" : "apiSlug"}
      {...rest}
      multiple={multiple}
      fullWidth={fullWidth}
      hiddenLabel={hiddenLabel !== undefined ? hiddenLabel : !fullWidth}
      value={selected}
      label={label || i18n("translate_service", "翻译服务")}
      options={options}
      onChange={onChange}
    />
  );
}

export function ScenePromptSelectControl({
  i18n,
  prompts = [],
  scene,
  apis = [],
  value,
  onChange,
  disabled = false,
  category,
  label,
  fullWidth = false,
  hiddenLabel,
  sx,
  variant,
  recognitionApi,
  structuredImageResults = true,
  ...rest
}) {
  if (category === PROMPT_CATEGORY_VLM)
    value = resolveVlmPromptSlug(value, recognitionApi);
  const displayLabel = label || i18n("translation_prompt", "翻译提示词");
  const isHiddenLabel = hiddenLabel !== undefined ? hiddenLabel : !fullWidth;

  const selectedSlugs = scene?.apiSlugs || [scene?.apiSlug || ""];
  const services = selectedSlugs.map((slug) =>
    apis.find((api) => api.apiSlug === slug)
  );
  const knownServices =
    selectedSlugs.length > 0 &&
    selectedSlugs.every(
      (slug, index) => slug && slug !== "*" && services[index]
    );
  const allowBatch =
    !knownServices ||
    services.some((api) => supportsServiceFeature(api, "batch"));
  const translationPrompts =
    category === PROMPT_CATEGORY_VLM
      ? getVlmPromptOptions(prompts, recognitionApi).filter(
          (prompt) => structuredImageResults || prompt.protocol !== "image-json"
        )
      : (Array.isArray(prompts) ? prompts : []).filter((prompt) =>
          category
            ? prompt?.category === category
            : prompt?.category === PROMPT_CATEGORY_USER ||
              (prompt?.category === PROMPT_CATEGORY_BATCH_SYSTEM && allowBatch)
        );
  const selectionKey = JSON.stringify(selectedSlugs);
  const previousSelection = useRef(selectionKey);
  useEffect(() => {
    const changed = previousSelection.current !== selectionKey;
    previousSelection.current = selectionKey;
    if (
      changed &&
      !category &&
      !disabled &&
      knownServices &&
      !allowBatch &&
      prompts.some(
        (prompt) =>
          prompt.slug === value &&
          prompt.category === PROMPT_CATEGORY_BATCH_SYSTEM
      )
    ) {
      onChange?.("");
    }
  }, [
    selectionKey,
    category,
    disabled,
    knownServices,
    allowBatch,
    prompts,
    value,
    onChange,
  ]);

  const getLabel = (prompt) => {
    const name = getPromptDisplayName(prompt, i18n);
    if (prompt.category === PROMPT_CATEGORY_BATCH_SYSTEM) {
      return `[聚合] ${name}`;
    }
    if (prompt.category === PROMPT_CATEGORY_SUBTITLE) {
      return `[字幕] ${name}`;
    }
    return name;
  };

  return (
    <SettingsSelect
      fullWidth={fullWidth}
      hiddenLabel={isHiddenLabel}
      label={displayLabel}
      value={
        translationPrompts.some((prompt) => prompt.slug === value) ? value : ""
      }
      disabled={disabled}
      helperText={
        value && !translationPrompts.some((prompt) => prompt.slug === value)
          ? i18n("plugin_prompt_unavailable", "原提示词不可用，已跟随默认")
          : undefined
      }
      onChange={onChange}
      sx={sx}
      variant={variant}
      {...rest}
      options={[
        {
          value: "",
          label: i18n("scene_prompt_follow_api", "跟随接口"),
          disabled: false,
        },
        ...translationPrompts.map((prompt) => ({
          value: prompt.slug,
          label: getLabel(prompt),
        })),
      ]}
    />
  );
}