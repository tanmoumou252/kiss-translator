import { browser } from "../libs/browser";
import { STOKEY_SETTING } from "../config/storage";
import { createOriginRuleManager } from "./originRules";
import { installPluginOriginRules } from "./originRulesBackground";

jest.mock("../libs/browser", () => ({
  browser: {
    storage: { onChanged: { addListener: jest.fn() } },
    runtime: { getURL: () => "chrome-extension://test-id/" },
  },
}));
jest.mock("../libs/storage", () => ({ getSettingWithDefault: jest.fn() }));
jest.mock("../libs/log", () => ({
  logger: { child: () => ({ warn: jest.fn() }) },
}));
jest.mock("./originRules", () => ({ createOriginRuleManager: jest.fn() }));

// ensurePluginOriginRules（外部插件执行前安装）已随插件体系删除。
test("startup and local settings changes synchronize rules", async () => {
  const refresh = jest.fn().mockResolvedValue(undefined);
  createOriginRuleManager.mockReturnValue({ refresh });
  installPluginOriginRules();
  installPluginOriginRules();
  expect(browser.storage.onChanged.addListener).toHaveBeenCalledTimes(1);
  expect(refresh).toHaveBeenCalledTimes(1);
  const changed = browser.storage.onChanged.addListener.mock.calls[0][0];
  changed({ other: {} }, "local");
  changed({ [STOKEY_SETTING]: {} }, "sync");
  expect(refresh).toHaveBeenCalledTimes(1);
  changed({ [STOKEY_SETTING]: {} }, "local");
  expect(refresh).toHaveBeenCalledTimes(2);
  expect(createOriginRuleManager).toHaveBeenCalledTimes(1);
});
