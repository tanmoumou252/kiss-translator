import {
  parseNativeDictionaryResponse,
  parseNativeSummaryResponse,
} from "./textResponses";
import { OPT_TRANS_CLAUDE } from "../config/apiConstants";

jest.mock("query-string", () => ({
  stringify: (value) => new URLSearchParams(value).toString(),
}));

describe("Claude responses with a thinking block first", () => {
  const thinkingFirst = {
    content: [
      { type: "thinking", thinking: "let me think", signature: "sig" },
      { type: "text", text: " answer " },
    ],
  };

  test("dictionary result is the first text block", () => {
    expect(parseNativeDictionaryResponse(thinkingFirst, OPT_TRANS_CLAUDE)).toBe(
      " answer "
    );
  });

  test("summary result is the first text block, trimmed", () => {
    expect(parseNativeSummaryResponse(thinkingFirst, OPT_TRANS_CLAUDE)).toBe(
      "answer"
    );
  });

  test("a response without a block array still reads content[0].text", () => {
    expect(
      parseNativeSummaryResponse(
        { content: { 0: { text: "single" } } },
        OPT_TRANS_CLAUDE
      )
    ).toBe("single");
  });
});
