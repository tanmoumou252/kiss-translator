import fs from "fs";
import path from "path";
import vm from "vm";

const source = fs.readFileSync(path.join(__dirname, "background.js"), "utf8");
const registrationCode = source.slice(
  source.indexOf("let msgDisplayScriptRegistration = null;"),
  source.indexOf("\n/**\n * 适配并转换当前浏览器的 UI 显示语言")
);

const deferred = () => {
  let resolve;
  let reject;
  const promise = new Promise((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
};

function createHarness(register) {
  const warn = jest.fn();
  const messenger = {
    messageDisplayScripts: register ? { register } : undefined,
  };
  const context = vm.createContext({
    messenger,
    logger: {
      child: () => ({ warn, info: jest.fn(), error: jest.fn() }),
    },
  });
  vm.runInContext(registrationCode, context);
  return {
    messenger,
    warn,
    register: () => context.registerMsgDisplayScript(),
  };
}

describe("Thunderbird message display script registration", () => {
  test("registers once for concurrent onInstalled and onStartup triggers", async () => {
    const pending = deferred();
    const register = jest.fn(() => pending.promise);
    const harness = createHarness(register);

    const first = harness.register();
    const second = harness.register();

    await Promise.resolve();
    expect(register).toHaveBeenCalledTimes(1);
    expect(register).toHaveBeenCalledWith({ js: [{ file: "/content.js" }] });

    pending.resolve();
    await expect(Promise.all([first, second])).resolves.toEqual([
      undefined,
      undefined,
    ]);
    expect(harness.warn).not.toHaveBeenCalled();
  });

  test("registers once when a second trigger arrives after the first settled", async () => {
    const register = jest.fn(async () => undefined);
    const harness = createHarness(register);

    await expect(harness.register()).resolves.toBeUndefined();
    await expect(harness.register()).resolves.toBeUndefined();

    expect(register).toHaveBeenCalledTimes(1);
  });

  test("clears the cache and logs a warning when registration fails", async () => {
    const error = new Error("register failed");
    const register = jest
      .fn()
      .mockRejectedValueOnce(error)
      .mockResolvedValueOnce();
    const harness = createHarness(register);

    await expect(harness.register()).resolves.toBeUndefined();
    expect(harness.warn).toHaveBeenCalledWith(
      "register message display script",
      error
    );

    await expect(harness.register()).resolves.toBeUndefined();
    expect(register).toHaveBeenCalledTimes(2);
  });

  test("does not throw when the messageDisplayScripts API is missing", async () => {
    const harness = createHarness(null);

    await expect(harness.register()).resolves.toBeUndefined();
    expect(harness.warn).toHaveBeenCalledTimes(1);
    expect(harness.warn.mock.calls[0][0]).toBe(
      "register message display script"
    );

    await expect(harness.register()).resolves.toBeUndefined();
    expect(harness.warn).toHaveBeenCalledTimes(2);
  });
});
