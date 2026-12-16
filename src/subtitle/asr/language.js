import {
  ASR_LANGUAGES,
  normalizeAsrLanguage,
} from "./asrLanguages";
import { OPT_LANGS_TO } from "../../providers/sdk/languageDictionary";

export const translationLanguageOptions = OPT_LANGS_TO.map(
  ([value, label]) => ({ value, label })
);

const codes = {
  cantonese: "yue",
  english: "en",
  japanese: "ja",
  korean: "ko",
  french: "fr",
  german: "de",
  spanish: "es",
  portuguese: "pt",
  italian: "it",
  russian: "ru",
  arabic: "ar",
  hindi: "hi",
};
export const asrLanguageOptions = () =>
  ASR_LANGUAGES.map((option) => ({
    ...option,
    value: codes[option.value] || option.value,
  }));
export function resolveAsrLanguage(identity, selected) {
  const language =
    selected === "auto"
      ? normalizeAsrLanguage(identity.sourceLanguage || "auto")
      : selected;
  if (["", "auto", "und", "mul", "zxx", "default"].includes(language))
    return "auto";
  return language;
}

const key = (identity) => `${identity.videoId}:${identity.trackId}`;
function languagePreferences(storageKey, defaultValue) {
  const choices = new Map();
  return {
    get(identity) {
      if (choices.has(key(identity))) return choices.get(key(identity));
      try {
        return (
          JSON.parse(localStorage.getItem(storageKey) || "{}")[key(identity)] ||
          defaultValue
        );
      } catch {
        return defaultValue;
      }
    },
    set(identity, value) {
      choices.delete(key(identity));
      choices.set(key(identity), value);
      if (choices.size > 200) choices.delete(choices.keys().next().value);
      try {
        const saved = JSON.parse(localStorage.getItem(storageKey) || "{}");
        delete saved[key(identity)];
        saved[key(identity)] = value;
        localStorage.setItem(
          storageKey,
          JSON.stringify(Object.fromEntries(Object.entries(saved).slice(-200)))
        );
      } catch {
        /* Recognition still works when site storage is unavailable. */
      }
    },
  };
}
export const asrLanguagePreferences = languagePreferences(
  "kiss-youtube-asr-languages",
  "auto"
);
export const asrTranslationPreferences = languagePreferences(
  "kiss-youtube-asr-translation-languages",
  undefined
);

export const recognitionIdentity = (identity, selected) =>
  selected === "auto"
    ? identity
    : { ...identity, recognitionLanguage: selected };
export function audioIdentity(identity) {
  const { recognitionLanguage, ...audio } = identity;
  return audio;
}
