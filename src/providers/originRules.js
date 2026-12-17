import { providerError } from "./capabilities";

// collectPluginOriginEntries（外部插件 Origin 重写）已随插件体系删除；
// 保留用户 orilist 的 Origin 规则安装/刷新链路。

export const ORIGIN_RULE_START_ID = 10000;
const ORIGIN_RULE_END_ID = 19999;

function userEntryKey(value) {
  try {
    const url = new URL(value);
    if (
      ["http:", "https:"].includes(url.protocol) &&
      !url.username &&
      !url.password &&
      url.pathname === "/" &&
      !url.search &&
      !url.hash
    )
      return `origin:${url.origin}`;
  } catch {
    // Existing user patterns are not required to be complete URLs.
  }
  return `pattern:${value}`;
}

export function buildOriginRules(setting, initiatorDomain) {
  const userEntries = Array.isArray(setting.orilist)
    ? setting.orilist
    : String(setting.orilist || "").split(/\n|,/);
  const seen = new Set();
  const rules = [];
  const add = (origin, condition, priority) => {
    const id = ORIGIN_RULE_START_ID + rules.length;
    if (id > ORIGIN_RULE_END_ID)
      throw providerError(
        "RESOURCE_BUDGET_EXCEEDED",
        "Origin rule range exhausted."
      );
    rules.push({
      id,
      priority,
      action: {
        type: "modifyHeaders",
        requestHeaders: [{ header: "Origin", operation: "set", value: origin }],
      },
      condition: {
        ...condition,
        resourceTypes: ["xmlhttprequest"],
        initiatorDomains: [initiatorDomain],
      },
    });
  };
  for (const raw of userEntries) {
    if (typeof raw !== "string" || !raw.trim()) continue;
    const value = raw.trim(),
      key = userEntryKey(value);
    if (seen.has(key)) continue;
    seen.add(key);
    add(value, { urlFilter: value }, 2);
  }
  return rules;
}

function ownsRule(rule, initiatorDomain) {
  return (
    rule.id >= ORIGIN_RULE_START_ID &&
    rule.id <= ORIGIN_RULE_END_ID &&
    rule.action?.type === "modifyHeaders" &&
    rule.action.requestHeaders?.some(
      (header) => header.header.toLowerCase() === "origin"
    ) &&
    rule.condition?.initiatorDomains?.includes(initiatorDomain)
  );
}

const signature = (rules) => JSON.stringify(rules);

/** Serial, coalesced configuration updates. Requests only await the current barrier. */
export function createOriginRuleManager({ dnr, getSetting, initiatorDomain }) {
  let revision = 0;
  let tail = Promise.resolve();
  let installedSignature;
  let failure;
  async function ready() {
    if (!revision) return refresh();
    let pending;
    do {
      pending = tail;
      await pending;
    } while (pending !== tail);
    if (failure) throw failure;
  }
  function refresh() {
    const version = ++revision;
    tail = tail.then(async () => {
      if (version !== revision) return;
      try {
        const setting = await getSetting();
        if (version !== revision) return;
        const rules = buildOriginRules(setting, initiatorDomain);
        const nextSignature = signature(rules);
        if (nextSignature !== installedSignature) {
          if (!dnr?.getDynamicRules || !dnr?.updateDynamicRules)
            throw providerError(
              "ORIGIN_REWRITE_UNSUPPORTED",
              "This browser does not support Origin rewriting."
            );
          const oldRules = await dnr.getDynamicRules();
          if (version !== revision) return;
          const owned = oldRules.filter((rule) =>
            ownsRule(rule, initiatorDomain)
          );
          if (owned.length || rules.length)
            await dnr.updateDynamicRules({
              removeRuleIds: owned.map((rule) => rule.id),
              addRules: rules,
            });
          installedSignature = nextSignature;
        }
        failure = undefined;
      } catch (error) {
        failure = providerError(
          "ORIGIN_REWRITE_FAILED",
          `Unable to synchronize Origin rules: ${error.message}`
        );
        if (error.code === "ORIGIN_REWRITE_UNSUPPORTED") failure = error;
      }
    });
    // The internal queue always resolves; callers explicitly observe the final status.
    return ready();
  }
  return { refresh };
}
