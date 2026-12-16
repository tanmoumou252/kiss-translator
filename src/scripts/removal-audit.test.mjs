// 移除审计 tripwire（行为契约 C6）：文件翻译/本地 AI/图片翻译/外部插件宿主/版本更新检测。
// 断言①删除文件全集路径不存在；②生产代码 grep 级无禁用符号残留（豁免：测试文件、
// 文档、src/libs/storage.js 中 C1 迁移函数内的删键字符串字面量）；③setting.js 不再导出
// DEFAULT_IMAGE_TRANSLATE_SETTING / DEFAULT_FILE_TRANSLATE_SETTING。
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

// storage.js 豁免：C1 迁移函数（migrateRemovedFeatureSettings）内的删键字符串
// 字面量是删键迁移的必然引用（契约 C6 豁免清单）。仅剔除这些许可字面量，
// 函数体内的可执行代码保持对禁用符号扫描可见（防止豁免面吞掉真实残留）。
// 函数体锚点＝标记之后的箭头函数体开括号（跳过默认参数中的 {}）。
// C6 豁免清单许可的删键字面量（与 storage.js 的 removedTopLevelKeys 对应）。
// 仅这些字面量豁免；函数体内其余字符（含可执行代码）原样保留给禁用符号扫描。
const MIGRATION_EXEMPT_LITERALS = new Set([
  "fileTranslateSetting",
  "imageTranslateSetting",
  "checkUpdate",
  "providerPlugins",
]);

function stripMigrationLiterals(rel, content) {
  if (rel.replaceAll("\\", "/") !== "src/libs/storage.js") return content;
  const marker = content.indexOf("migrateRemovedFeatureSettings");
  if (marker === -1) return content;
  const arrow = content.indexOf("=>", marker);
  if (arrow === -1) return content;
  const braceStart = content.indexOf("{", arrow);
  if (braceStart === -1) return content;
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
  const bodyEnd = Math.min(i + 1, content.length);
  // 函数体内逐字符扫描：许可删键字面量置空为 ""，其余原样输出。
  const body = content.slice(braceStart, bodyEnd);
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
    out += ch;
    j += 1;
  }
  return content.slice(0, braceStart) + out + content.slice(bodyEnd);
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

test("C6-3 setting.js no longer exports removed default settings", () => {
  const content = readFileSync(join(ROOT, "src/config/setting.js"), "utf8");
  for (const symbol of [
    "DEFAULT_IMAGE_TRANSLATE_SETTING",
    "DEFAULT_FILE_TRANSLATE_SETTING",
  ]) {
    assert.ok(
      !content.includes(symbol),
      `setting.js still references ${symbol}`
    );
  }
});