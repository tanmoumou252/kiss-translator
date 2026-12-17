import { act } from "react";
import { createRoot } from "react-dom/client";
import { Simulate } from "react-dom/test-utils";
import {
  ServiceFormHeader,
  serviceTransportFeatures,
  AsrDurationSetting,
  ServiceTimeoutSetting,
} from "./ServiceForm";
import { builtinPlugins, createBuiltinInstance } from "../../builtin-plugins";
import { API_SPE_TYPES } from "../../config/api";
import fs from "fs";

// discovery 链上的 ESM/扩展依赖在 Jest 27 需 mock（与其他 Options 套件一致）。
jest.mock("query-string", () => ({
  stringify: (object) => new URLSearchParams(object).toString(),
}));
jest.mock("@streamparser/json", () =>
  jest.requireActual(
    "../../../node_modules/@streamparser/json/dist/cjs/index.js"
  )
);
jest.mock("webextension-polyfill", () => ({}));
jest.mock("../../apis", () => ({ apiTranslate: jest.fn() }));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

test("ASR duration setting has the 20-second default, integer bounds and an editable invalid draft", async () => {
  const node = document.createElement("div");
  document.body.append(node);
  const root = createRoot(node);
  const onChange = jest.fn();
  const api = {
    apiType: "Plugin",
    provider: { capabilities: { transcribe: { handler: "transcribe" } } },
  };
  try {
    await act(async () =>
      root.render(<AsrDurationSetting api={api} onChange={onChange} />)
    );
    let input = node.querySelector("input");
    expect(input.value).toBe("20");
    expect([input.min, input.max, input.step]).toEqual(["1", "300", "1"]);
    await act(async () => Simulate.change(input, { target: { value: "12" } }));
    expect(onChange).toHaveBeenCalledWith(12);
    await act(async () =>
      root.render(
        <AsrDurationSetting
          api={{ ...api, asrMaxDurationSeconds: 1.5 }}
          onChange={onChange}
        />
      )
    );
    input = node.querySelector("input");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(input.value).toBe("1.5");
    await act(async () =>
      root.render(
        <AsrDurationSetting
          api={{ ...api, enabledCapabilities: [] }}
          onChange={onChange}
        />
      )
    );
    expect(node.querySelector("input")).toBeNull();
  } finally {
    await act(async () => root.unmount());
    node.remove();
  }
});

// 插件默认提示词槽位（PluginPromptSettings）与外部来源头部分支用例
// 已随插件体系删除。

jest.mock("../../hooks/I18n", () => ({
  useI18n: () => require("../../config/i18n").newI18n("zh"),
}));

test("every compiled service uses effective task descriptors for batch/stream controls", () => {
  const rows = [];
  for (const plugin of builtinPlugins) {
    const api = createBuiltinInstance(plugin.services[0].id, "probe", "Probe");
    // Cross-check the new form against the established request-adapter feature
    // classification, rather than repeating the form's descriptor calculation.
    const expected = {
      batch: API_SPE_TYPES.batch.has(api.apiType),
      stream: API_SPE_TYPES.stream.has(api.apiType),
    };
    expect(serviceTransportFeatures(api)).toEqual(expected);
    rows.push({ apiType: api.apiType, ...expected });
  }
  fs.mkdirSync("tmp", { recursive: true });
  fs.writeFileSync(
    "tmp/service-form-feature-audit.json",
    JSON.stringify(rows, null, 2)
  );
});

test("external ASR over localhost can override timestamp support and restores the saved choice", () => {
  const node = document.createElement("div");
  document.body.append(node);
  const root = createRoot(node),
    changed = jest.fn();
  const api = {
    apiType: "Plugin",
    sourceType: "local",
    url: "http://localhost:9000",
    provider: {
      implementation: { kind: "script" },
      capabilities: { transcribe: {} },
    },
  };
  try {
    act(() =>
      root.render(
        <AsrDurationSetting
          api={api}
          onChange={jest.fn()}
          onTimestampChange={changed}
        />
      )
    );
    let select = node.querySelector('select[name="asrTimestampSupport"]');
    expect(select.disabled).toBe(false);
    expect(select.value).toBe("auto");
    act(() => Simulate.change(select, { target: { value: "supported" } }));
    expect(changed).toHaveBeenCalledWith("supported");
    act(() =>
      root.render(
        <AsrDurationSetting
          api={{ ...api, asrTimestampSupport: "supported" }}
          onChange={jest.fn()}
          onTimestampChange={changed}
        />
      )
    );
    select = node.querySelector('select[name="asrTimestampSupport"]');
    expect(select.value).toBe("supported");
  } finally {
    act(() => root.unmount());
    node.remove();
  }
});

test.each([undefined, 30, 600])(
  "service timeout shows a default of 120 and preserves the saved value %s",
  async (httpTimeout) => {
    const node = document.createElement("div");
    document.body.append(node);
    const root = createRoot(node);
    const onChange = jest.fn();
    try {
      await act(async () =>
        root.render(
          <ServiceTimeoutSetting api={{ httpTimeout }} onChange={onChange} />
        )
      );
      const input = node.querySelector('input[name="httpTimeout"]');
      expect(input.value).toBe(String(httpTimeout ?? 120));
      expect([input.min, input.max]).toEqual(["1", "600"]);
      for (const value of [1, 600]) {
        await act(async () =>
          Simulate.change(input, { target: { value: String(value) } })
        );
        expect(onChange).toHaveBeenLastCalledWith(value);
      }
    } finally {
      await act(async () => root.unmount());
      node.remove();
    }
  }
);
