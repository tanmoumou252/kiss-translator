// 移除审计 tripwire（行为契约 C6）：文件翻译/本地 AI/图片翻译/外部插件宿主/版本更新检测/字幕翻译板块。
// 断言①删除文件全集路径不存在；②生产代码 grep 级无禁用符号残留（豁免：测试文件、
// 文档、src/libs/storage.js 中 C1 迁移函数（migrateRemovedFeatureSettings /
// migrateSubtitleRemoval / purgeSubtitleCaches）内的删键/删缓存字符串字面量，
// 及迁移函数体内 V6 已发布迁移的 subtitleSetting 成员标识符——见 C6-2b 断言）；
// ③setting.js 不再导出 DEFAULT_IMAGE_TRANSLATE_SETTING / DEFAULT_FILE_TRANSLATE_SETTING
// / DEFAULT_SUBTITLE_SETTING。
// 写作时（删除前）必红，删除完成后转绿。
import test from "node:test";
import assert from "node:assert/strict";
import {
  existsSync,
  readFileSync,
  readdirSync,
  statSync,
} from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

// --- ① 删除文件全集：目录级断言 ---
const REMOVED_DIRS = [
  "src/fileTranslation",
  "src/libs/imageTranslate",
  "src/libs/epub",
  "src/libs/pdf",
  "src/libs/document",
  "src/localAi",
  "src/views/FileTranslate",
  "src/views/ImageTranslate",
  "src/views/Options/LocalAiTabs",
  // 字幕翻译板块（含 ASR/视频摘要/断句演练场）
  "src/subtitle",
  "testdata/subtitle-samples",
];

// --- ① 删除文件全集：文件级断言 ---
const REMOVED_FILES = [
  // 文件翻译入口/桥接/页面/配置
  "src/fileTranslate.js",
  "src/fileBridge.js",
  "src/fileBridge.test.js",
  "public/file-translate.html",
  "src/views/Options/FileTranslate.js",
  "src/views/Options/FileTranslate.test.js",
  "src/views/Options/ImageViewerDialog.js",
  "src/views/Options/ImageViewerDialog.test.js",
  "src/config/locales/fileTranslate.js",
  "src/config/fileTranslationSites.json",
  "src/libs/fileTranslate.js",
  "src/libs/fileTranslate.test.js",
  "src/libs/fileTranslationScheduling.test.js",
  "src/libs/fileTranslationService.js",
  "src/libs/fileTranslationService.test.js",
  "src/libs/zipOutput.js",
  "src/libs/translationTasks.js",
  "src/scripts/file-translation-build.test.mjs",
  "src/scripts/debug-edge.mjs",
  "src/scripts/pdf-viewer-css-loader.cjs",
  "src/scripts/pdf-viewer-css-loader.test.mjs",
  "src/scripts/verify-pdf-structure.mjs",
  // 图片翻译
  // 执行期复核（计划 254/312 行授权）：apis/vision.js 的保留面消费方
  // builtin-plugins/runtime.js:22,302（内置网络 AI parseImage 执行器）存活，
  // 按「消费方全部在删除面内才删」条件判定：不删除。
  "src/views/Options/ImageTranslate.js",
  "src/views/Options/ImageTranslate.test.js",
  "src/background.imageTranslate.test.js",
  "src/config/locales/imageTranslate.js",
  // 本地 AI
  "src/libs/localAiBackground.js",
  "src/libs/localAiBackground.test.js",
  "src/libs/localAiTransport.js",
  "src/libs/localAiTransport.test.js",
  "src/builtin-plugins/local.js",
  "src/builtin-plugins/local.test.js",
  "src/builtin-plugins/local-asr-runtime.js",
  "src/builtin-plugins/local-asr-runtime.test.js",
  "src/config/locales/localAi.js",
  "src/config/localModelTasks.json",
  "src/config/localModelTasks.test.js",
  "src/apis/trans.localai.test.js",
  "src/views/Options/LocalAi.js",
  "src/views/Options/LocalModelSelect.js",
  "src/views/Options/LocalModelSelect.test.js",
  "src/views/Options/LocalModelDownload.js",
  "src/views/Options/LocalModelDownload.test.js",
  "src/components/LocalServiceNotice.js",
  "src/components/LocalServiceNotice.test.js",
  "src/components/ExtensionLocalServiceNotice.js",
  "vite.config.local-ai.ts",
  "src/scripts/local-ai-cache.mjs",
  "src/scripts/sync-local-model-tasks.mjs",
  "src/scripts/paddle-assets.mjs",
  "src/scripts/verify-doc-browser.mjs",
  "src/scripts/verify-doc-reference.mjs",
  // 外部插件体系：providers 删除子集（外部插件专属）
  "src/providers/package.js",
  "src/providers/package.test.js",
  "src/providers/packageStore.js",
  "src/providers/packageNetwork.js",
  "src/providers/packageNetwork.test.js",
  "src/providers/packageSource.js",
  "src/providers/packageSource.test.js",
  "src/providers/packageCatalog.js",
  "src/providers/packageFingerprint.js",
  "src/providers/pluginDirectory.js",
  "src/providers/pluginDirectory.test.js",
  "src/providers/upgrade.js",
  "src/providers/upgrade.test.js",
  "src/providers/upgradeStorage.js",
  "src/providers/upgradeStorage.test.js",
  "src/providers/updatePreview.js",
  "src/providers/updatePreview.test.js",
  "src/providers/freeTier.js",
  "src/providers/resources.js",
  "src/providers/resources.test.js",
  "src/providers/declarative.js",
  "src/providers/declarative.test.js",
  "src/providers/declarativeRules.js",
  "src/providers/declarativeIntegration.test.js",
  "src/providers/protocolCapabilities.js",
  "src/providers/protocolCapabilities.test.js",
  "src/providers/scriptExecutor.js",
  "src/providers/scriptExecutor.test.js",
  "src/providers/scriptWorker.js",
  "src/providers/scriptIntegration.test.js",
  "src/providers/workerFactory.js",
  "src/providers/contracts.ts",
  "src/providers/runtime.js",
  "src/providers/backgroundInvocation.js",
  "src/providers/backgroundInvocation.test.js",
  "src/providers/hostLease.js",
  "src/providers/hostLease.test.js",
  "src/providers/localAsrRouting.js",
  "src/providers/imageResult.js",
  "src/providers/imageResult.test.js",
  "src/providers/testSupport/packages.js",
  // 外部插件体系：插件 UI 全集
  "src/views/Options/ProviderPlugins.js",
  "src/views/Options/ProviderPlugins.test.js",
  "src/views/Options/PluginInstanceFields.js",
  "src/views/Options/PluginInstanceFields.test.js",
  "src/views/Options/PluginPromptSettings.js",
  "src/views/Options/PluginPromptSettings.test.js",
  "src/views/Options/PluginPromptPreview.js",
  "src/views/Options/PluginPromptPreview.test.js",
  "src/views/Options/PluginDirectory.js",
  "src/views/Options/PluginDirectory.test.js",
  "src/views/Options/PluginDescription.js",
  "src/views/Options/PluginFreeBadge.js",
  "src/views/Options/PluginFreeBadge.test.js",
  "src/views/Options/PluginNetworkDetails.js",
  "src/views/Options/PluginUpdatePreview.js",
  "src/views/Options/PluginUpdatePreview.test.js",
  "src/views/Options/limitPluginDescription.js",
  "src/views/Options/limitPluginDescription.test.js",
  "src/views/Options/ServiceUpgrade.js",
  "src/views/Options/ServiceUpgrade.test.js",
  "src/hooks/ProviderPackages.js",
  // 字幕翻译板块（含 ASR/视频摘要/断句演练场）：入口/引导/桥接/页面/本地化/脚本/测试
  "src/injector-subtitle.js",
  "src/subtitleBootstrap.js",
  "src/injectors/youtubeBridge.js",
  "src/injectors/youtubeBridge.test.js",
  "src/injectors/youtubeAudioBridge.js",
  "src/injectors/youtubeAudioBridge.test.js",
  "src/injectors/xmlhttp.js",
  "src/libs/youtubeBridgeRegistration.js",
  "src/libs/youtubeBridgeRegistration.test.js",
  "src/libs/subtitleIndexAlign.js",
  "src/libs/subtitleIndexAlign.test.js",
  "src/hooks/Subtitle.js",
  "src/views/Options/Subtitle.js",
  "src/views/Options/Subtitle.test.js",
  "src/views/Options/SubtitleSegmentationPlayground.js",
  "src/views/Options/SubtitleSegmentationPlayground.test.js",
  "src/config/locales/youtubeCaptions.js",
  "src/config/locales/subtitlePlayground.js",
  "src/config/locales/asr.js",
  "src/scripts/test-subtitle-segmentation.js",
  "src/scripts/subtitle-samples.mjs",
  "src/scripts/verify-asr-aac.mjs",
  "src/apis/trans.subtitle.test.js",
];

test("C6-1 removed directories no longer exist", () => {
  const present = REMOVED_DIRS.filter((rel) => existsSync(join(ROOT, rel)));
  assert.deepEqual(present, [], `removed directories still present: ${present.join(", ")}`);
});

test("C6-1 removed files no longer exist", () => {
  const present = REMOVED_FILES.filter((rel) => existsSync(join(ROOT, rel)));
  assert.deepEqual(
    present,
    [],
    `removed files still present:\n${present.join("\n")}`
  );
});

// --- ② 生产代码禁用符号扫描 ---
const FORBIDDEN_SUBSTRINGS = [
  "OPT_TRANS_LOCALAI",
  "fileTranslateSetting",
  "imageTranslateSetting",
  "checkUpdate",
  "MSG_LOCAL_AI_",
  "local-ai://",
  "executeImagePipeline",
  "openFileTranslatePage",
  "fetchLatestVersion",
  "localModelTasks",
  "invokeBackgroundPlugin",
  "installProviderHost",
  // 字幕翻译板块（策展红线：不得加入 BUILTINAI/chromeTranslate/chromeDetect 等保留面
  // 符号，不得加入裸 "subtitle"——过宽会误伤保留文案与合法标识）。
  "subtitleSetting",
  "segmentSubtitle",
  "MSG_YOUTUBE_CAPTION_CACHE",
  "injector-subtitle",
  "runSubtitle",
  "apiSubtitle",
  "PROMPT_CATEGORY_SUBTITLE",
  "createStreamingSubtitleParser",
  "handleSummarize",
  "apiSummarizeVideo",
  "apiSummarizeContext",
  "kiss-youtube-captions",
  "kiss-youtube-asr",
  "YouTubeCaptionProvider",
  "subtitleBootstrap",
];
// imageResult：大小写敏感 + 词边界，不得误伤 structuredImageResults 等驼峰子串。
const FORBIDDEN_WORD = /\bimageResult\b/g;

const SCAN_ROOTS = ["src", "public"];
const EXTRA_SCAN_FILES = ["config-overrides.js"];

const isTestFile = (rel) =>
  /\.(test|spec)\.[cm]?[jt]sx?$/.test(rel) ||
  rel.split(/[\\/]/).includes("__tests__") ||
  rel.split(/[\\/]/).includes("testSupport") ||
  rel.endsWith("removal-audit.test.mjs");

const isScannable = (rel) =>
  /\.(js|mjs|cjs|ts|tsx|jsx|json|html)$/.test(rel) && !isTestFile(rel);

function walk(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    if (entry === "node_modules" || entry === ".git") continue;
    const abs = join(dir, entry);
    const rel = abs.slice(ROOT.length + 1);
    const st = statSync(abs);
    if (st.isDirectory()) walk(abs, out);
    else if (isScannable(rel)) out.push(rel);
  }
  return out;
}

// storage.js 豁免：C1 迁移函数（migrateRemovedFeatureSettings / migrateSubtitleRemoval /
// purgeSubtitleCaches）内的删键/删缓存字符串字面量是移除迁移的必然引用（契约 C6 豁免清单）。
// 仅剔除这些许可字面量，函数体内的可执行代码保持对禁用符号扫描可见（防止豁免面吞掉真实残留，
// 见 C6-2b 探针断言）。
// 函数体锚点＝标记之后的箭头函数体开括号（跳过默认参数中的 {}）。
// 另：V6 已发布迁移函数（计划契约要求一行不动）以成员标识符 next.subtitleSetting
// 形式引用被删键（属性访问而非字符串字面量）——因此迁移函数体内（字符串上下文之外）
// 额外豁免整词标识符 subtitleSetting；可执行代码探针仍保持可见。
// C6 豁免清单许可的删键字面量（与 storage.js 迁移函数体内的删键/删缓存引用对应）。
// 仅这些字面量豁免；函数体内其余字符（含可执行代码）原样保留给禁用符号扫描。
const MIGRATION_EXEMPT_LITERALS = new Set([
  "fileTranslateSetting",
  "imageTranslateSetting",
  "checkUpdate",
  "providerPlugins",
  // 字幕板块 V7：migrateSubtitleRemoval 删键字面量。
  "subtitleSetting",
  "segPromptId",
  "subtitlePromptId",
  "subtitlePromptSlug",
  "subtitlePrompt",
  "subtitle prompt",
  "summary prompt",
  // 字幕板块 V7：purgeSubtitleCaches 缓存键字面量（kiss-youtube-* 为禁用符号，
  // 删缓存迁移的必然引用）。
  "kiss-youtube-captions",
  "kiss-youtube-asr",
  "kiss-youtube-asr-languages",
  "kiss-youtube-asr-translation-languages",
]);

// 迁移函数体内额外豁免的整词成员标识符（V6 已发布迁移的属性访问所致，见上注）。
const MIGRATION_EXEMPT_IDENTIFIERS = ["subtitleSetting"];
const MIGRATION_MARKERS = [
  "migrateRemovedFeatureSettings",
  "migrateSubtitleRemoval",
  "purgeSubtitleCaches",
];
const IDENT_CHAR = /[A-Za-z0-9_$]/;

function findMigrationFunctionBody(content, marker) {
  const markerIdx = content.indexOf(marker);
  if (markerIdx === -1) return null;
  const arrow = content.indexOf("=>", markerIdx);
  if (arrow === -1) return null;
  const braceStart = content.indexOf("{", arrow);
  if (braceStart === -1) return null;
  let depth = 0;
  let inStr = null;
  let i = braceStart;
  for (; i < content.length; i += 1) {
    const ch = content[i];
    if (inStr) {
      if (ch === "\\") i += 1;
      else if (ch === inStr) inStr = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") inStr = ch;
    else if (ch === "{") depth += 1;
    else if (ch === "}") {
      depth -= 1;
      if (depth === 0) break;
    }
  }
  return { braceStart, bodyEnd: Math.min(i + 1, content.length) };
}

// 函数体内逐字符扫描：许可删键字面量置空为 ""，许可整词标识符跳过，其余原样输出。
function stripMigrationBody(body) {
  let out = "";
  let j = 0;
  let strQuote = null;
  let literalStart = -1;
  while (j < body.length) {
    const ch = body[j];
    if (strQuote) {
      if (ch === "\\") j += 2;
      else if (ch === strQuote) {
        const value = body.slice(literalStart + 1, j);
        out += MIGRATION_EXEMPT_LITERALS.has(value)
          ? '""'
          : body.slice(literalStart, j + 1);
        strQuote = null;
        j += 1;
      } else j += 1;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      strQuote = ch;
      literalStart = j;
      j += 1;
      continue;
    }
    const exemptIdent = MIGRATION_EXEMPT_IDENTIFIERS.find(
      (ident) =>
        body.startsWith(ident, j) &&
        !IDENT_CHAR.test(body[j - 1] ?? "") &&
        !IDENT_CHAR.test(body[j + ident.length] ?? "")
    );
    if (exemptIdent) {
      j += exemptIdent.length;
      continue;
    }
    out += ch;
    j += 1;
  }
  return out;
}

function stripMigrationLiterals(rel, content) {
  if (rel.replaceAll("\\", "/") !== "src/libs/storage.js") return content;
  let next = content;
  for (const marker of MIGRATION_MARKERS) {
    const range = findMigrationFunctionBody(next, marker);
    if (!range) continue;
    const body = next.slice(range.braceStart, range.bodyEnd);
    next =
      next.slice(0, range.braceStart) +
      stripMigrationBody(body) +
      next.slice(range.bodyEnd);
  }
  return next;
}

const scanFiles = () => {
  const files = [];
  for (const root of SCAN_ROOTS) {
    const abs = join(ROOT, root);
    if (existsSync(abs)) walk(abs, files);
  }
  for (const rel of EXTRA_SCAN_FILES) {
    if (existsSync(join(ROOT, rel))) files.push(rel);
  }
  return files;
};

test("C6-2 no forbidden symbols remain in production code", () => {
  const violations = [];
  for (const rel of scanFiles()) {
    const raw = readFileSync(join(ROOT, rel), "utf8");
    const content = stripMigrationLiterals(rel, raw);
    const lines = content.split("\n");
    lines.forEach((line, idx) => {
      for (const symbol of FORBIDDEN_SUBSTRINGS) {
        if (line.includes(symbol)) {
          violations.push(`${rel}:${idx + 1} [${symbol}] ${line.trim().slice(0, 120)}`);
        }
      }
      const wordMatch = line.match(FORBIDDEN_WORD);
      if (wordMatch) {
        violations.push(`${rel}:${idx + 1} [imageResult] ${line.trim().slice(0, 120)}`);
      }
    });
  }
  assert.deepEqual(
    violations,
    [],
    `forbidden symbol residue:\n${violations.join("\n")}`
  );
});

test("C6-2b migration exemption strips only permitted key literals", () => {
  const synthetic = [
    "export const migrateRemovedFeatureSettings = (setting = {}) => {",
    '  const keys = ["fileTranslateSetting", "providerPlugins"];',
    "  executeImagePipeline();",
    '  const tag = "local-ai://worker";',
    "  return { ...setting, keys };",
    "};",
  ].join("\n");
  const stripped = stripMigrationLiterals("src/libs/storage.js", synthetic);
  // 许可的删键字面量被豁免（扫描不可见）。
  assert.ok(!stripped.includes("fileTranslateSetting"));
  assert.ok(!stripped.includes("providerPlugins"));
  // 可执行代码与非许可字面量必须保持可见（豁免不得吞掉真实残留）。
  assert.ok(stripped.includes("executeImagePipeline"));
  assert.ok(stripped.includes("local-ai://worker"));
});

test("C6-2b V7 migration exemption strips key literals without swallowing code", () => {
  const synthetic = [
    "export const migrateSubtitleRemoval = (setting = {}) => {",
    '  if ("subtitleSetting" in setting) delete setting.subtitleSetting;',
    "  executeImagePipeline();",
    '  const tag = "local-ai://worker";',
    "  return setting;",
    "};",
  ].join("\n");
  const stripped = stripMigrationLiterals("src/libs/storage.js", synthetic);
  // 许可的删键字面量与 V6 式成员访问被豁免（扫描不可见）。
  assert.ok(!stripped.includes('"subtitleSetting"'));
  assert.ok(!stripped.includes("setting.subtitleSetting"));
  // 可执行代码与非许可字面量必须保持可见（豁免不得吞掉真实残留）。
  assert.ok(stripped.includes("executeImagePipeline"));
  assert.ok(stripped.includes("local-ai://worker"));
});

test("C6-2b cache purge exemption strips cache key literals without swallowing code", () => {
  const synthetic = [
    "export const purgeSubtitleCaches = async () => {",
    '  indexedDB.deleteDatabase("kiss-youtube-captions");',
    '  localStorage.removeItem("kiss-youtube-asr-languages");',
    "  executeImagePipeline();",
    "};",
  ].join("\n");
  const stripped = stripMigrationLiterals("src/libs/storage.js", synthetic);
  // 许可的删缓存键字面量被豁免（扫描不可见）。
  assert.ok(!stripped.includes("kiss-youtube-captions"));
  assert.ok(!stripped.includes("kiss-youtube-asr-languages"));
  // 可执行代码必须保持可见（豁免不得吞掉真实残留）。
  assert.ok(stripped.includes("executeImagePipeline"));
});

test("C6-3 setting.js no longer exports removed default settings", () => {
  const content = readFileSync(join(ROOT, "src/config/setting.js"), "utf8");
  for (const symbol of [
    "DEFAULT_IMAGE_TRANSLATE_SETTING",
    "DEFAULT_FILE_TRANSLATE_SETTING",
    "DEFAULT_SUBTITLE_SETTING",
  ]) {
    assert.ok(
      !content.includes(symbol),
      `setting.js still references ${symbol}`
    );
  }
});

// --- C6-4：已清理孤儿 i18n 键防回潮（期望值来源＝行为契约 C-1 死键清单） ---
// 行首两空格缩进 + `: {` 形态锚定，防前缀同形存活键（如 capability_translate）误报。
const REMOVED_ORPHAN_I18N_KEYS = [
  "ocr_service",
  "ocr_service_empty",
  "layout_service",
  "layout_service_empty",
  "ocr_service_missing_guide",
  "goto_service_config",
  "compute_device_helper",
  "capability_translation",
  "capability_summarization",
  "capability_ocr",
  "capability_layout",
  "model_downloading_title",
  "model_downloading_desc",
  "model_download_stalled",
  "switch_to_network_ai",
];

test("C6-4 orphan i18n keys stay removed", () => {
  const i18n = readFileSync(join(ROOT, "src/config/i18n.js"), "utf8");
  const plugins = readFileSync(
    join(ROOT, "src/config/locales/providerPlugins.js"),
    "utf8"
  );
  const residue = [];
  for (const key of REMOVED_ORPHAN_I18N_KEYS) {
    if (new RegExp(`^  ${key}: \\{`, "m").test(i18n)) {
      residue.push(`src/config/i18n.js still defines ${key}`);
    }
  }
  if (
    /^  plugin_no_external_plugins_installed_import_a_zip_or_local_folder_or_enter_a_:/m.test(
      plugins
    )
  ) {
    residue.push(
      "providerPlugins.js still defines plugin_no_external_plugins_installed_*"
    );
  }
  if (
    /^  plugin_uninstall_and_remove_its_synced_index_existing_instances_and_their_sna:/m.test(
      plugins
    )
  ) {
    residue.push(
      "providerPlugins.js still defines plugin_uninstall_and_remove_*"
    );
  }
  if (
    /^  plugin_the_downloaded_version_or_fingerprint_differs_from_the_synced_index_us:/m.test(
      plugins
    )
  ) {
    residue.push(
      "providerPlugins.js still defines plugin_the_downloaded_version_*"
    );
  }
  if (
    /^  plugin_default_templates_in_the_current_package_existing_instances_may_use_di:/m.test(
      plugins
    )
  ) {
    residue.push(
      "providerPlugins.js still defines plugin_default_templates_*"
    );
  }
  assert.deepEqual(
    residue,
    [],
    `orphan i18n key residue:\n${residue.join("\n")}`
  );
});

// --- C6-5：formatBytes 死导出防回潮（期望值来源＝行为契约 C-2） ---

test("C6-5 formatBytes stays removed from utils.js", () => {
  const utils = readFileSync(join(ROOT, "src/libs/utils.js"), "utf8");
  assert.ok(
    !utils.includes("formatBytes"),
    "src/libs/utils.js still references formatBytes"
  );
});

// --- C6-6：营销面死宣称防回潮（期望值来源＝行为契约 C-3 死宣称清单） ---
// 短语集经磁盘逐字核实；不含可能合法共现的泛词（Ollama、KISS-Worker、OCR 等能力通名）。
// 历史档案（docs/archive/、CHANGELOG.md）不在扫描面内——档案中的死词是事实陈述。
const MARKETING_SCAN_FILES = [
  "docs/store/README.md",
  "docs/store/zh_CN.txt",
  "docs/store/zh_TW.txt",
  "docs/store/en.txt",
  "docs/store/ja.txt",
  "docs/store/ko.txt",
  "docs/store/de.txt",
  "docs/store/es.txt",
  "docs/store/fr.txt",
  "docs/store/ru.txt",
  "docs/store/tr.txt",
  "docs/store/vi.txt",
  "public/_locales/zh_CN/messages.json",
  "public/_locales/zh_TW/messages.json",
  "public/_locales/en/messages.json",
  "public/_locales/ja/messages.json",
  "public/_locales/ko/messages.json",
  "public/_locales/de/messages.json",
  "public/_locales/es/messages.json",
  "public/_locales/fr/messages.json",
  "public/_locales/ru/messages.json",
  "public/_locales/tr/messages.json",
  "public/_locales/vi/messages.json",
  "public/index.html",
  "src/homepage/content.js",
  "src/homepage/App.js",
];

const MARKETING_FORBIDDEN = [
  "PDF",
  "EPUB",
  "文件翻译",
  "截图翻译",
  "图片翻译",
  "本地 AI",
  "本地AI",
  "本地离线AI",
  "本机離線AI",
  "端侧",
  "YouTube 双语字幕",
  "Local AI",
  "local AI",
  "ローカル AI",
  "ローカルAI",
  "로컬 AI",
  "로컬 모델",
  "local models",
  "本地模型",
  "ローカルモデル",
  "lokale Modelle",
  "modelos locales",
  "modeles locaux",
  "IA locale",
  "IA local",
  "локальные модели",
  "локального ИИ",
  "yerel yapay zeka",
  "mô hình cục bộ",
  "AI cục bộ",
  "翻译插件",
  "插件生态",
];

test("C6-6 marketing surfaces carry no removed-subsystem claims", () => {
  const violations = [];
  for (const rel of MARKETING_SCAN_FILES) {
    const content = readFileSync(join(ROOT, rel), "utf8");
    content.split("\n").forEach((line, idx) => {
      for (const token of MARKETING_FORBIDDEN) {
        if (line.includes(token)) {
          violations.push(
            `${rel}:${idx + 1} [${token}] ${line.trim().slice(0, 100)}`
          );
        }
      }
    });
  }
  assert.deepEqual(
    violations,
    [],
    `marketing residue:\n${violations.join("\n")}`
  );
});

// --- C6-7：README 形态与 fork 归指防回潮（期望值来源＝行为契约 C-4/C-6 与 lean-readme 红线） ---

test("C6-7 README family and fork attribution stay in shape", () => {
  const readme = readFileSync(join(ROOT, "README.md"), "utf8");
  assert.ok(
    readme.includes("## Fork 说明"),
    "README.md missing '## Fork 说明' section"
  );
  const readmeLines = readme.replace(/\n+$/, "").split("\n").length;
  assert.ok(
    readmeLines >= 35 && readmeLines <= 55,
    `README.md line count ${readmeLines} outside 35-55 lean-readme budget`
  );
  for (const rel of ["README.en.md", "README.ja.md", "README.ko.md"]) {
    const content = readFileSync(join(ROOT, rel), "utf8");
    const stubLines = content.replace(/\n+$/, "").split("\n").length;
    assert.ok(
      stubLines <= 10,
      `${rel} exceeds 10-line stub budget: ${stubLines}`
    );
    assert.ok(
      content.includes("README.md"),
      `${rel} stub must link to the Chinese README`
    );
  }
  const env = readFileSync(join(ROOT, ".env"), "utf8");
  assert.ok(
    /^REACT_APP_HOMEPAGE=https:\/\/github\.com\/tanmoumou252\/kiss-translator$/m.test(
      env
    ),
    ".env REACT_APP_HOMEPAGE does not point to the fork"
  );
  // E20 人类裁决：fork 无商店上架/release/油猴托管，获取面只存在源码编译；
  // RELEASES_URL/SITEURL/LOGOURL/USERSCRIPT 变量已随消费面一并移除，禁止回潮。
  for (const gone of [
    "REACT_APP_RELEASES_URL",
    "REACT_APP_SITEURL",
    "REACT_APP_LOGOURL",
    "REACT_APP_USERSCRIPT_DOWNLOADURL",
    "REACT_APP_USERSCRIPT_IOS_DOWNLOADURL",
  ]) {
    assert.ok(
      !new RegExp(`^${gone}=`,"m").test(env),
      `.env must not re-introduce removed acquisition variable ${gone}`
    );
  }
});