// Package the Firefox build into a local-installable .xpi with a fixed add-on ID.
import bestzip from "bestzip";
import fs from "node:fs/promises";
import path from "node:path";

const buildDir = path.resolve("build");
const firefoxDir = path.join(buildDir, "firefox");
const outPath = path.join(buildDir, "firefox-local.xpi");
const expectedId = "kiss-translator-dev@example.org";

const manifest = JSON.parse(
  await fs.readFile(path.join(firefoxDir, "manifest.json"), "utf8")
);
const actualId = manifest.browser_specific_settings?.gecko?.id;
if (actualId !== expectedId) {
  throw new Error(
    `Firefox manifest gecko.id must be "${expectedId}", got "${actualId}".`
  );
}

await fs.rm(outPath, { force: true });
await bestzip.nodeZip({
  cwd: firefoxDir,
  source: "*",
  destination: outPath,
});

console.log(`Created ${path.relative(process.cwd(), outPath)} (${expectedId})`);
