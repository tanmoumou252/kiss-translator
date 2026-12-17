import { invokeScene } from "./sceneInvocation";
import { invokeService } from "./serviceRuntime";
import { invokeBridgedService } from "./bridgeInvocation";
import * as client from "../libs/client";
jest.mock("../libs/client", () => ({ __esModule: true, isExt: true }));
jest.mock("./serviceRuntime", () => ({ invokeService: jest.fn() }));
jest.mock("./bridgeInvocation", () => ({ invokeBridgedService: jest.fn() }));

beforeEach(() => {
  jest.clearAllMocks();
  client.isExt = true;
});

test("legacy records use compiled native dispatch without external permission or Sval", () => {
  const old = { apiSlug: "unchanged", apiType: "OpenAI", key: "mock" };
  const before = JSON.stringify(old);
  const input = { text: "hello" };
  invokeScene(old, "dictionary", input);
  expect(invokeService).toHaveBeenCalledWith(
    old,
    "dictionary",
    input,
    expect.objectContaining({
      timeoutMs: 120000,
      deadlineAt: expect.any(Number),
    })
  );
  expect(invokeBridgedService).not.toHaveBeenCalled();
  expect(JSON.stringify(old)).toBe(before);
});

test("an external snapshot routes by existing instance ID through the privileged bridge", () => {
  const external = {
    apiSlug: "external",
    provider: { implementation: { kind: "script" } },
  };
  const input = { text: "hello" };
  invokeScene(external, "dictionary", input, { timeoutMs: 100 });
  expect(invokeBridgedService).toHaveBeenCalledWith(
    "external",
    "dictionary",
    input,
    expect.objectContaining({ timeoutMs: 100, deadlineAt: expect.any(Number) })
  );
});
