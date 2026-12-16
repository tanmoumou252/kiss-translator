import {
  buildOriginRules,
  createOriginRuleManager,
} from "./originRules";
import { validatePermissions } from "./instances";

// 外部插件 Origin 重写（collectPluginOriginEntries/ensure）用例已随插件体系
// 删除；保留用户 orilist 规则安装/刷新链路与权限校验用例。

const A = "https://a.example",
  B = "https://b.example";
const domains = (rules) => rules.map((r) => r.action.requestHeaders[0].value);

function fixture(setting, initial = []) {
  let current = setting;
  let rules = initial;
  const dnr = {
    getDynamicRules: jest.fn(async () => rules),
    updateDynamicRules: jest.fn(async ({ removeRuleIds, addRules }) => {
      rules = [
        ...rules.filter((r) => !removeRuleIds.includes(r.id)),
        ...addRules,
      ];
    }),
  };
  const getSetting = jest.fn(async () => current);
  const manager = createOriginRuleManager({
    dnr,
    getSetting,
    initiatorDomain: "extension-id",
  });
  return {
    manager,
    dnr,
    getSetting,
    set: (value) => {
      current = value;
    },
    rules: () => rules,
  };
}

test("user origins install as priority-2 urlFilter rules without changing saved settings", () => {
  const setting = { orilist: `${A},\n${A}`, transApis: [] };
  const before = JSON.stringify(setting);
  const rules = buildOriginRules(setting, "extension-id");
  expect(domains(rules)).toEqual([A]);
  expect(rules.map((r) => r.priority)).toEqual([2]);
  expect(JSON.stringify(setting)).toBe(before);
});

test("normalizes complete user-origin identities but preserves existing pattern semantics", () => {
  const rules = buildOriginRules(
    {
      orilist: `https://A.EXAMPLE:443/,${A},a.example/path,a.example/path`,
    },
    "extension-id"
  );
  expect(domains(rules)).toEqual(["https://A.EXAMPLE:443/", "a.example/path"]);
  expect(rules[1].condition.urlFilter).toBe("a.example/path");
});

test("rule conditions stay scoped to the extension initiator", () => {
  const [rule] = buildOriginRules({ orilist: [A] }, "extension-id");
  expect(rule.condition.initiatorDomains).toEqual(["extension-id"]);
  expect(rule.condition.resourceTypes).toEqual(["xmlhttprequest"]);
});

test.each([
  null,
  "https://a.example",
  ["https://a.example/"],
  ["https://a.example/path"],
  ["https://a.example?q=1"],
  ["https://*.example"],
  [B],
  ["ftp://a.example"],
])("rejects invalid or out-of-permission declarations: %j", (originRewrite) => {
  expect(() =>
    validatePermissions({ network: [A], originRewrite }, [])
  ).toThrow();
});

test("duplicate valid declarations are accepted and deduplicated", () => {
  expect(() =>
    validatePermissions({ network: [A], originRewrite: [A, A] }, [])
  ).not.toThrow();
  expect(domains(buildOriginRules({ orilist: `${A},${A}` }, "extension-id"))).toEqual(
    [A]
  );
});

test("removing a user origin removes only its own rules on refresh", async () => {
  const f = fixture({ orilist: `${A}\n${B}` });
  await f.manager.refresh();
  expect(domains(f.rules())).toEqual([A, B]);
  f.dnr.updateDynamicRules.mockClear();
  f.set({ orilist: A });
  await f.manager.refresh();
  expect(f.dnr.updateDynamicRules).toHaveBeenCalledTimes(1);
  expect(domains(f.rules())).toEqual([A]);
});

test("repeated identical settings do not cause browser updates", async () => {
  const f = fixture({ orilist: A });
  await f.manager.refresh();
  await f.manager.refresh();
  expect(f.dnr.updateDynamicRules).toHaveBeenCalledTimes(1);
});

test("coalesces pending changes and applies the newest settings", async () => {
  const f = fixture({ orilist: A });
  const first = f.manager.refresh();
  f.set({ orilist: B });
  const second = f.manager.refresh();
  await Promise.all([first, second]);
  expect(domains(f.rules())).toEqual([B]);
  expect(f.dnr.updateDynamicRules).toHaveBeenCalledTimes(1);
});

test("startup reconciles stale Origin rules but preserves CSP and unrelated rules", async () => {
  const stale = buildOriginRules({ orilist: B }, "extension-id");
  const csp = { id: 1, action: { type: "modifyHeaders", responseHeaders: [] } };
  const unrelated = { id: 25000, action: { type: "block" } };
  const f = fixture({ orilist: A }, [csp, unrelated, ...stale]);
  await f.manager.refresh();
  expect(f.rules()).toContain(csp);
  expect(f.rules()).toContain(unrelated);
  expect(
    domains(f.rules().filter((r) => r.id >= 10000 && r.id < 20000))
  ).toEqual([A]);
});

test("failed synchronization can recover", async () => {
  const f = fixture({ orilist: A });
  f.dnr.updateDynamicRules.mockRejectedValueOnce(new Error("quota exceeded"));
  await expect(f.manager.refresh()).rejects.toMatchObject({
    code: "ORIGIN_REWRITE_FAILED",
  });
  await f.manager.refresh();
});

test("unsupported browsers report a feature error", async () => {
  const manager = createOriginRuleManager({
    dnr: undefined,
    getSetting: async () => ({ orilist: A }),
    initiatorDomain: "id",
  });
  await expect(manager.refresh()).rejects.toMatchObject({
    code: "ORIGIN_REWRITE_UNSUPPORTED",
  });
});

test("wildcard rewrite origins remain forbidden even if the network list contains them", () => {
  expect(() =>
    validatePermissions(
      { network: ["https://*.example"], originRewrite: ["https://*.example"] },
      []
    )
  ).toThrow();
});