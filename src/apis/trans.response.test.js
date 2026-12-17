// 由 trans.localai.test.js 迁出的保留网络断言（步骤 7）：OpenAI 兼容协议
// 的不完整/完整响应解析与历史配对行为。本地 AI 用例随删除面消失。
import { parseTransRes } from "./trans";
import {
  OPT_TRANS_EPHONEAI,
  OPT_TRANS_APIMART,
  OPT_TRANS_OPENAI,
} from "../config";

jest.mock("query-string", () => ({
  stringify: (obj) => new URLSearchParams(obj).toString(),
}));

jest.mock("@streamparser/json", () => ({ JSONParser: jest.fn() }));

jest.mock("../libs/fetch", () => ({
  fetchData: jest.fn(),
  fetchStream: jest.fn(),
}));

jest.mock("../libs/client", () => ({
  isExt: true,
}));

jest.mock("../libs/browser", () => ({
  isBg: () => false,
}));

describe("network response validation stays isolated from other services", () => {
  const options = {
    texts: ["one", "two"],
    useBatchFetch: true,
    batchProtocol: "json",
  };
  test.each([OPT_TRANS_EPHONEAI, OPT_TRANS_APIMART])(
    "%s parses incomplete responses like OpenAI",
    async (apiType) => {
      const response = {
        choices: [
          { message: { role: "assistant", content: '[{"id":0,"text":"一"}]' } },
        ],
      };
      const expected = await parseTransRes(response, {
        ...options,
        apiType: OPT_TRANS_OPENAI,
      });
      expect(expected).toHaveLength(1);
      await expect(
        parseTransRes(response, { ...options, apiType })
      ).resolves.toEqual(expected);
    }
  );
  test.each([OPT_TRANS_EPHONEAI, OPT_TRANS_APIMART, OPT_TRANS_OPENAI])(
    "%s parses complete responses and records history",
    async (apiType) => {
      const message = {
        role: "assistant",
        content: '[{"id":0,"text":"一"},{"id":1,"text":"二"}]',
      };
      const userMsg = { role: "user", content: "one, two" };
      const history = { addPair: jest.fn() };
      const result = await parseTransRes(
        { choices: [{ message }] },
        { ...options, apiType, userMsg, history }
      );
      expect(result).toHaveLength(2);
      expect(history.addPair).toHaveBeenCalledWith(userMsg, message);
    }
  );
});
