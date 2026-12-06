import { readFileSync, readdirSync } from "fs";
import path from "path";

const read = (rel) => readFileSync(path.resolve(__dirname, rel), "utf8");

// 消费口径：实色高亮须走 var(--kt-hl, #00c853)，半透明伴生档须走
// color-mix(in srgb, var(--kt-hl, #00c853) <α>%, transparent)。幅本按文件真实形态
// 区分：cssText 模板串 / React style 对象 / 模板串内插表达式。计数锚锁定
// 各载体的语义绿声明数（imageSourceHighlight 2、screenshotOverlay 4）。
const TOKEN_VAR = /var\(\s*--kt-hl\s*,\s*#00c853\s*\)/g;
const HEX = /#00c853/gi;
// 等价色异写禁令：rgb(0 200 83 / α)、hsl(150 …) 等写法绕过 hex/rgba 形态锁，
// 按「语义而非写法」判私造绿，负向夹具逐型钉死。
const EQUIV_COLOR =
  /rgb\(\s*0[\s,]+200[\s,]+83\b|rgba\(\s*0\s*,\s*200\s*,\s*83\b|hsl\(\s*150(?:\s|deg)/gi;
const TOKEN_MIX =
  /color-mix\(\s*in srgb,\s*var\(\s*--kt-hl\s*,\s*#00c853\s*\)\s*\d+(?:\.\d+)?%\s*,\s*transparent\s*\)/gi;
const THIN_LINE_COMMENT = /^\s*\/\/.*$/gm;
const BLOCK_COMMENT = /\/\*[\s\S]*?\*\//g;

const count = (source, pattern) => (source.match(pattern) || []).length;

// 剥注释后计数：注释里写「回退 #00c853」属合法文档行为，不得触发假红。
const stripComments = (source) =>
  source.replace(BLOCK_COMMENT, "").replace(THIN_LINE_COMMENT, "");

// 消费不变量：至少一处 token 消费；每个 #00c853 都是 var(--kt-hl, …) 的
// fallback（裸 hex 计数不得超过 token 计数）；零等价色私造。
const satisfiesInvariants = (source) => {
  const body = stripComments(source);
  const token = count(body, TOKEN_VAR);
  return (
    token > 0 && count(body, HEX) === token && count(body, EQUIV_COLOR) === 0
  );
};

const expectations = [
  { file: "imageSourceHighlight.js", token: 2, mix: 1 },
  { file: "screenshotOverlay.js", token: 4, mix: 1 },
];

// 目录枚举：新增实现文件若私造语义绿也须入锁，不靠硬编码 2 文件。
// 判据取「文件源码含高亮绿字面量或 token 消费」，与锁主题同口径。
const trackedFiles = readdirSync(__dirname).filter(
  (file) =>
    file.endsWith(".js") &&
    !file.endsWith(".test.js") &&
    /#00c853|--kt-hl/i.test(read(file))
);

const fixtures = [
  {
    name: "a bare semantic-green hex without the token fallback must fail",
    body: "const c = { border: '2px solid #00c853' };\n",
    assert: (body) => {
      expect(count(body, HEX)).toBe(1);
      expect(count(body, TOKEN_VAR)).toBe(0);
      expect(satisfiesInvariants(body)).toBe(false);
    },
  },
  {
    name: "a raw rgba(0, 200, 83 companion must fail",
    body: "const c = { background: 'rgba(0, 200, 83, 0.2)' };\n",
    assert: (body) => {
      expect(count(body, EQUIV_COLOR)).toBe(1);
      expect(satisfiesInvariants(body)).toBe(false);
    },
  },
  {
    name: "a color-mix that feeds a bare hex instead of the token must fail",
    body: "const c = { background: 'color-mix(in srgb, #00c853 20%, transparent)' };\n",
    assert: (body) => {
      expect(count(body, TOKEN_MIX)).toBe(0);
      expect(satisfiesInvariants(body)).toBe(false);
    },
  },
  {
    name: "a modern rgb() spelling of the same semantic green must fail",
    body: "const c = { background: 'rgb(0 200 83 / 8%)' };\n",
    assert: (body) => {
      expect(count(body, HEX)).toBe(0);
      expect(count(body, EQUIV_COLOR)).toBeGreaterThan(0);
      expect(satisfiesInvariants(body)).toBe(false);
    },
  },
  {
    name: "an hsl() spelling of the same semantic green must fail",
    body: "const c = { background: 'hsl(150deg 100% 39% / 8%)' };\n",
    assert: (body) => {
      expect(count(body, HEX)).toBe(0);
      expect(count(body, EQUIV_COLOR)).toBeGreaterThan(0);
      expect(satisfiesInvariants(body)).toBe(false);
    },
  },
];

describe("image translate semantic green token-consumption tripwire", () => {
  test("every implementation file that touches semantic green is tracked", () => {
    // 新增文件含语义绿字面量或 token 消费却未进锚清单即红。
    const tracked = expectations.map((e) => e.file);
    for (const file of trackedFiles) {
      expect(tracked).toContain(file);
    }
  });

  test.each(expectations)(
    "$file: every semantic-green literal consumes the --kt-hl token",
    ({ file, token, mix }) => {
      const source = read(file);
      const body = stripComments(source);
      expect(token).toBeGreaterThan(0);
      // 计数锚：token 消费数与 color-mix 数锁定既有语义绿声明，防漏改或新增私造。
      expect(count(body, TOKEN_VAR)).toBe(token);
      expect(count(body, TOKEN_MIX)).toBe(mix);
      expect(satisfiesInvariants(source)).toBe(true);
    }
  );

  test.each(fixtures)("$name", ({ body, assert }) => {
    assert(body);
  });

  test("compliant token consumption satisfies every invariant", () => {
    // 正向：token 实色 + token 派生透明档并存时全部不变量成立，防护栏误伤合法消费。
    const good =
      "const c = {\n" +
      "  border: '2px solid var(--kt-hl, #00c853)',\n" +
      "  background: 'color-mix(in srgb, var(--kt-hl, #00c853) 8%, transparent)',\n" +
      "};\n";
    expect(count(good, TOKEN_VAR)).toBe(2);
    expect(count(good, TOKEN_MIX)).toBe(1);
    expect(count(good, HEX)).toBe(count(good, TOKEN_VAR));
    expect(count(good, EQUIV_COLOR)).toBe(0);
    expect(satisfiesInvariants(good)).toBe(true);
  });

  test("a comment documenting the fallback hex does not trigger a false red", () => {
    // 注释里说明回退色值是合法文档行为，剥注释后不参与计数锚。
    const documented =
      "/* 宿主不可达，回退 #00c853 保持可见绿。 */\n" +
      "const c = { border: '2px solid var(--kt-hl, #00c853)' };\n";
    expect(count(documented, HEX)).toBe(2);
    expect(satisfiesInvariants(documented)).toBe(true);
  });

  test.each([
    {
      file: "imageSourceHighlight.js",
      declarations: [
        /border:\s*2px solid var\(--kt-hl,\s*#00c853\)/,
        /box-shadow:\s*0 0 0 2px color-mix\(in srgb,\s*var\(--kt-hl,\s*#00c853\)\s*20%,\s*transparent\)/,
      ],
    },
    {
      file: "screenshotOverlay.js",
      declarations: [
        /border:\s*2px dashed var\(--kt-hl,\s*#00c853\)/,
        /background:\s*color-mix\(in srgb,\s*var\(--kt-hl,\s*#00c853\)\s*8%,\s*transparent\)/,
        /border:\s*"2px solid var\(--kt-hl,\s*#00c853\)"/,
        /borderColor:\s*"var\(--kt-hl,\s*#00c853\)"/,
      ],
    },
  ])(
    "$file: production declarations survive source-level assertions",
    ({ file, declarations }) => {
      // 六处生产样式此前无声明级断言，color-mix 拼写错误或声明被破坏仍会全绿。
      const body = stripComments(read(file));
      for (const declaration of declarations) {
        expect(body).toMatch(declaration);
      }
    }
  );
});
