import {
  OPT_TRANS_APIMART,
  OPT_TRANS_DEEPSEEK,
  OPT_TRANS_OPENCODEGO,
  OPT_TRANS_SILICONFLOW,
  OPT_TRANS_XIAOMIMIMO,
  OPT_TRANS_ALIYUNBAILIAN,
  OPT_TRANS_CEREBRAS,
  OPT_TRANS_ZAI,
  OPT_TRANS_EPHONEAI,
  OPT_TRANS_OPENAI,
  OPT_TRANS_GEMINI,
  OPT_TRANS_GEMINI_2,
  OPT_TRANS_CLAUDE,
  OPT_TRANS_OLLAMA,
  OPT_TRANS_OPENROUTER,
  OPT_TRANS_ORCAROUTER,
  OPT_TRANS_REQUESTY,
  OPT_TRANS_CUSTOMIZE,
} from "../config/apiConstants";
import { claudeResponseText } from "./claude";
import { geminiResponseText, geminiText } from "./gemini";

// Vendor text shapes are compiled adapters; the scene receives Markdown/text/cues.
export function parseNativeDictionaryResponse(res, apiType) {
  switch (apiType) {
    case OPT_TRANS_EPHONEAI:
    case OPT_TRANS_APIMART:
    case OPT_TRANS_OPENAI:
    case OPT_TRANS_DEEPSEEK:
    case OPT_TRANS_OPENCODEGO:
    case OPT_TRANS_SILICONFLOW:
    case OPT_TRANS_XIAOMIMIMO:
    case OPT_TRANS_ALIYUNBAILIAN:
    case OPT_TRANS_CEREBRAS:
    case OPT_TRANS_ZAI:
    case OPT_TRANS_GEMINI_2:
    case OPT_TRANS_OPENROUTER:
    case OPT_TRANS_ORCAROUTER:
    case OPT_TRANS_REQUESTY:
    case OPT_TRANS_OLLAMA:
      return res?.choices?.[0]?.message?.content || "";
    case OPT_TRANS_GEMINI:
      return geminiResponseText(res);
    case OPT_TRANS_CLAUDE:
      return claudeResponseText(res) || "";
    case OPT_TRANS_CUSTOMIZE:
      if (typeof res === "string") return res;
      return res?.text || res?.result || "";
    default:
  }

  throw new Error("parse dictionary result: apiType not matched", apiType);
}

export function parseNativeSummaryResponse(res, apiType) {
  switch (apiType) {
    case OPT_TRANS_EPHONEAI:
    case OPT_TRANS_APIMART:
    case OPT_TRANS_OPENAI:
    case OPT_TRANS_DEEPSEEK:
    case OPT_TRANS_OPENCODEGO:
    case OPT_TRANS_SILICONFLOW:
    case OPT_TRANS_XIAOMIMIMO:
    case OPT_TRANS_ALIYUNBAILIAN:
    case OPT_TRANS_CEREBRAS:
    case OPT_TRANS_ZAI:
    case OPT_TRANS_GEMINI_2:
    case OPT_TRANS_OPENROUTER:
    case OPT_TRANS_ORCAROUTER:
    case OPT_TRANS_REQUESTY:
    case OPT_TRANS_OLLAMA:
      return res?.choices?.[0]?.message?.content?.trim() || "";
    case OPT_TRANS_GEMINI:
      return geminiResponseText(res).trim() || "";
    case OPT_TRANS_CLAUDE:
      return claudeResponseText(res)?.trim() || "";
    case OPT_TRANS_CUSTOMIZE:
      if (typeof res === "string") return res.trim();
      return (
        res?.choices?.[0]?.message?.content?.trim() ||
        geminiText(res?.candidates?.[0]?.content?.parts).trim() ||
        claudeResponseText(res)?.trim() ||
        ""
      );
    default:
      return "";
  }
}
