import test from "node:test";
import assert from "node:assert/strict";
import { crc32, createZip } from "../src/zip.js";
import { exportEntries, packageReadme, safeName, serverProperties } from "../src/templates.js";

function decodeStoredEntries(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const text = new TextDecoder();
  const entries = new Map();
  let offset = 0;
  while (view.getUint32(offset, true) === 0x04034b50) {
    const nameLength = view.getUint16(offset + 26, true);
    const extraLength = view.getUint16(offset + 28, true);
    const size = view.getUint32(offset + 18, true);
    const name = text.decode(bytes.subarray(offset + 30, offset + 30 + nameLength));
    const dataStart = offset + 30 + nameLength + extraLength;
    const data = bytes.subarray(dataStart, dataStart + size);
    assert.equal(view.getUint32(offset + 14, true), crc32(data));
    entries.set(name, text.decode(data));
    offset = dataStart + size;
  }
  assert.equal(view.getUint32(offset, true), 0x02014b50);
  return { entries, centralOffset: offset };
}

test("creates a valid UTF-8 ZIP with checksums and executable Unix setup scripts", () => {
  const zip = createZip([
    { name: "hello.txt", data: "Hello,世界" },
    { name: "start.sh", data: "#!/bin/sh\n" },
  ], new Date("2026-12-30T12:00:00Z"));
  const { entries, centralOffset } = decodeStoredEntries(zip);
  assert.equal(entries.get("hello.txt"), "Hello,世界");
  assert.equal(entries.get("start.sh"), "#!/bin/sh\n");
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  assert.equal(view.getUint32(centralOffset + 38, true) >>> 16, 0o100644);
  const secondEntry = centralOffset + 46 + new TextEncoder().encode("hello.txt").length;
  assert.equal(view.getUint32(secondEntry + 38, true) >>> 16, 0o100755);
  assert.equal(view.getUint32(zip.length - 22, true), 0x06054b50);
});

test("rejects unsafe and duplicate archive paths", () => {
  for (const name of ["../secret", "a/../secret", "/rooted", "a\\b"]) {
    assert.throws(() => createZip([{ name, data: "x" }]), /Invalid ZIP entry path/);
  }
  assert.throws(() => createZip([{ name: "same", data: "" }, { name: "same", data: "" }]), /Duplicate ZIP entry/);
});

test("exports a clean package without binaries or EULA acceptance", () => {
  const profile = { id: "p1", name: "Cedar Valley", minecraftVersion: "1.20.4", software: "Paper", platform: "Linux", ramGb: 4, purpose: "Friends & family" };
  const entries = exportEntries(profile, [], false);
  const names = entries.map((entry) => entry.name);
  assert.deepEqual(names, ["README.txt", "server.properties", "setup.bat", "start.bat", "setup.sh", "start.sh"]);
  const archive = decodeStoredEntries(createZip(entries)).entries;
  assert.match(archive.get("README.txt"), /No server JAR or third-party binaries/);
  assert.match(archive.get("README.txt"), /Only if you agree/);
  assert.match(archive.get("setup.sh"), /command -v java/);
  assert.match(archive.get("start.bat"), /-Xmx4G -jar server\.jar/);
  assert.match(archive.get("start.sh"), /-Xmx4G/);
  assert.equal(archive.has("eula.txt"), false);
});

test("configured export includes explicit non-executable rule data", () => {
  const profile = { id: "p1", name: "Test", minecraftVersion: "1.21", software: "Vanilla", platform: "Windows", ramGb: 3, purpose: "Testing" };
  const rule = { id: "r1", name: "Welcome", condition: "Player joins", action: "Send message", profileId: "p1" };
  const archive = decodeStoredEntries(createZip(exportEntries(profile, [rule], true))).entries;
  assert.deepEqual(JSON.parse(archive.get("rules.json")), { executable: false, rules: [rule] });
  assert.match(archive.get("README.txt"), /not executable plugins/);
  assert.deepEqual(JSON.parse(archive.get("profile.json")), profile);
});

test("escapes server property metacharacters and creates safe export names", () => {
  assert.equal(serverProperties({ name: "a:b=c\\d\nnext" }).includes("motd=a\\:b\\=c\\\\d next"), true);
  assert.equal(safeName("../../A nice world"), "A-nice-world");
  assert.equal(safeName(""), "mserver");
  assert.match(packageReadme({ name: "Test", minecraftVersion: "1.21", software: "Paper", platform: "Linux", ramGb: 2, purpose: "Test" }, false), /No server JAR/);
});

test("refuses unsafe memory values before creating a startup script", () => {
  assert.throws(() => exportEntries({ ramGb: "2 & echo injected" }), /Memory allocation must be a whole number/);
});
