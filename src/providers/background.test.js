import browser from "webextension-polyfill";
import { installProviderRelay } from "./background";
import { getSettingWithDefault } from "../libs/storage";
import { serveProviderPort } from "./host";
import { STOKEY_SETTING } from "../config/storage";
jest.mock("webextension-polyfill", () => ({
  runtime: { onConnect: { addListener: jest.fn() } },
  storage: { onChanged: { addListener: jest.fn() } },
}));
jest.mock("../libs/storage", () => ({ getSettingWithDefault: jest.fn() }));
jest.mock("./bridge", () => ({
  PROVIDER_PORT: "client",
  PROVIDER_HOST_PORT: "host",
}));
jest.mock("./host", () => ({ serveProviderPort: jest.fn() }));

const flush = async () => {
  for (let i = 0; i < 15; i++) await Promise.resolve();
};
function event() {
  const listeners = [];
  return {
    addListener: (fn) => listeners.push(fn),
    emit: (value) => {
      for (const fn of listeners) fn(value);
    },
  };
}
function client() {
  const connection = {
    name: "client",
    onMessage: event(),
    onDisconnect: event(),
    postMessage: jest.fn(),
  };
  // Real Chrome only emits onDisconnect on the other end of an explicit close.
  connection.disconnect = jest.fn();
  return connection;
}
// 外部插件执行器已随插件体系删除：in-flight 会话仅存 SystemTTS 原生路径。
function setup() {
  jest.clearAllMocks();
  getSettingWithDefault.mockResolvedValue({
    transApis: ["one", "two"].map((apiSlug) => ({
      apiSlug,
      apiType: "SystemTTS",
      enabledCapabilities: ["speak"],
    })),
  });
  installProviderRelay();
  return {
    connect: browser.runtime.onConnect.addListener.mock.calls[0][0],
    change: browser.storage.onChanged.addListener.mock.calls[0][0],
  };
}

test("delete one instance across pages without cancelling a different instance", async () => {
  const relay = setup();
  const pages = [client(), client(), client()];
  for (const [index, page] of pages.entries()) {
    relay.connect(page);
    page.onMessage.emit({
      type: "start",
      serviceId: index === 2 ? "two" : "one",
      capability: "speak",
    });
  }
  await flush();
  expect(serveProviderPort).toHaveBeenCalledTimes(3);
  relay.change(
    { [STOKEY_SETTING]: { newValue: { transApis: [{ apiSlug: "two" }] } } },
    "local"
  );
  expect(pages[0].disconnect).toHaveBeenCalledTimes(1);
  expect(pages[1].disconnect).toHaveBeenCalledTimes(1);
  expect(pages[2].disconnect).not.toHaveBeenCalled();
  expect(pages[0].postMessage).toHaveBeenCalledWith(
    expect.objectContaining({
      type: "error",
      error: expect.objectContaining({ code: "SERVICE_UNAVAILABLE" }),
    })
  );
});

test("ordinary edits preserve in-flight sessions; disable cancels them", async () => {
  const relay = setup();
  const page = client();
  relay.connect(page);
  page.onMessage.emit({
    type: "start",
    serviceId: "one",
    capability: "speak",
  });
  await flush();
  relay.change(
    {
      [STOKEY_SETTING]: {
        newValue: JSON.stringify({
          transApis: [{ apiSlug: "one", voice: "changed" }],
        }),
      },
    },
    "local"
  );
  expect(page.disconnect).not.toHaveBeenCalled();
  relay.change(
    {
      [STOKEY_SETTING]: {
        newValue: JSON.stringify({
          transApis: [{ apiSlug: "one", isDisabled: true }],
        }),
      },
    },
    "local"
  );
  expect(page.disconnect).toHaveBeenCalledTimes(1);
  expect(page.postMessage.mock.calls.at(-1)[0].error.code).toBe(
    "SERVICE_UNAVAILABLE"
  );
});

test("storage churn alone does not cancel active sessions", async () => {
  const relay = setup();
  const pages = [client(), client()];
  pages.forEach(relay.connect);
  pages.forEach((page, index) =>
    page.onMessage.emit({
      type: "start",
      serviceId: index ? "two" : "one",
      capability: "speak",
    })
  );
  await flush();
  expect(serveProviderPort).toHaveBeenCalledTimes(2);
  relay.change(
    { "kiss-provider-plugin-grant:shared": { newValue: undefined } },
    "local"
  );
  pages.forEach((page) => expect(page.disconnect).not.toHaveBeenCalled());
  relay.change({ [STOKEY_SETTING]: { newValue: { transApis: [] } } }, "local");
  pages.forEach((page) => expect(page.disconnect).toHaveBeenCalledTimes(1));
});
