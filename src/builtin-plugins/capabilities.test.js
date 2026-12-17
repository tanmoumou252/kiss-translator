import { resolveBuiltinCapabilities } from "./capabilities";
import { OPT_TRANS_OPENAI } from "../config/apiConstants";
import { builtinServiceDefinitions } from "./definitions";
import {
  projectApiCapabilities,
  supportsVlmApi,
} from "../config/serviceSelection";

// 本地 AI 能力裁剪用例随删除面移除；保留面断言：旧存档描述符不能复活 VLM 能力。
test.each(Object.keys(builtinServiceDefinitions))(
  "%s cannot regain VLM capability from an old saved descriptor",
  (apiType) => {
    const api = {
      apiType,
      enabledCapabilities: ["parseImage"],
      provider: {
        ...builtinServiceDefinitions[apiType],
        apiVersion: 1,
        capabilities: {
          parseImage: {
            handler: "parseImage",
            inputModalities: ["image"],
            outputModes: ["complete"],
          },
        },
      },
    };
    expect(resolveBuiltinCapabilities(api)).not.toHaveProperty("parseImage");
    expect(
      projectApiCapabilities(api).provider.capabilities
    ).not.toHaveProperty("parseImage");
    expect(supportsVlmApi(api)).toBe(false);
  }
);

test("legacy user Hook argument mutation cannot alter another instance's compiled descriptors", async () => {
  const first = await resolveBuiltinCapabilities({ apiType: OPT_TRANS_OPENAI });
  first.translate.handler = "changed";
  first.translate.batch.supported = false;
  const second = await resolveBuiltinCapabilities({
    apiType: OPT_TRANS_OPENAI,
  });
  expect(second.translate.handler).toBe("translate");
  expect(second.translate.batch.supported).toBe(true);
});
