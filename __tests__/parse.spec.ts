import assert from "node:assert/strict";
import { describe, it } from "node:test";
import parse from "../index.js";

describe("diff parser", () => {
  it("should parse null", () => {
    assert.strictEqual(parse(null).length, 0);
  });

  it("should parse empty string", () => {
    assert.strictEqual(parse("").length, 0);
  });

  it("should parse whitespace", () => {
    assert.strictEqual(parse(" ").length, 0);
  });

  it("should parse simple git-like diff", () => {
    const diff = `\
diff --git a/file b/file
index 123..456 789
--- a/file
+++ b/file
@@ -1,2 +1,2 @@
- line1
+ line2\
`;
    const files = parse(diff);
    assert.strictEqual(files.length, 1);
    const file = files[0];
    assert.strictEqual(file.from, "file");
    assert.strictEqual(file.to, "file");
    assert.strictEqual(file.oldMode, "789");
    assert.strictEqual(file.newMode, "789");
    assert.strictEqual(file.deletions, 1);
    assert.strictEqual(file.additions, 1);
    assert.strictEqual(file.chunks.length, 1);
    const chunk = file.chunks[0];
    assert.strictEqual(chunk.content, "@@ -1,2 +1,2 @@");
    assert.strictEqual(chunk.changes.length, 2);
    assert.strictEqual(chunk.changes[0].content, "- line1");
    assert.strictEqual(chunk.changes[1].content, "+ line2");
  });

  it("should parse file names when diff.mnemonicPrefix equals true", () => {
    const diff = `\
diff --git i/file w/file
index 123..456 789
--- i/file
+++ w/file
@@ -1,2 +1,2 @@
- line1
+ line2\
`;
    const files = parse(diff);
    assert.strictEqual(files.length, 1);
    const file = files[0];
    assert.strictEqual(file.from, "file");
    assert.strictEqual(file.to, "file");
  });

  it("should parse simple git-like diff with file enclosed by double-quote", () => {
    const diff = `\
diff --git "a/file1" "b/file2"
similarity index 100%
rename from "file1"
rename to "file2"\
`;
    const files = parse(diff);
    assert.strictEqual(files.length, 1);
    const file = files[0];
    assert.strictEqual(file.from, "file1");
    assert.strictEqual(file.to, "file2");
    assert.strictEqual(file.chunks.length, 0);
  });

  it("should parse file names for changed binaries with spaces in their names", () => {
    const diff = `\
diff --git a/Artsy_Tests/ReferenceImages/ARTopMenuViewControllerSpec/selects 'home' by default as ipad@2x.png b/Artsy_Tests/ReferenceImages/ARTopMenuViewControllerSpec/selects 'home' by default as ipad@2x.png
index fc72ba34b..ec373e9a4 100644
Binary files a/Artsy_Tests/ReferenceImages/ARTopMenuViewControllerSpec/selects 'home' by default as ipad@2x.png and b/Artsy_Tests/ReferenceImages/ARTopMenuViewControllerSpec/selects 'home' by default as ipad@2x.png differ\
`;
    const files = parse(diff);
    assert.strictEqual(files.length, 1);
    const file = files[0];
    assert.strictEqual(
      file.from,
      "Artsy_Tests/ReferenceImages/ARTopMenuViewControllerSpec/selects 'home' by default as ipad@2x.png"
    );
    assert.strictEqual(
      file.to,
      "Artsy_Tests/ReferenceImages/ARTopMenuViewControllerSpec/selects 'home' by default as ipad@2x.png"
    );
    assert.strictEqual(file.oldMode, "100644");
    assert.strictEqual(file.newMode, "100644");
    assert.strictEqual(file.binary, true);
  });

  it("should recognize binary summaries with unquoted Unicode separators", () => {
    for (const name of ["a\u2028b", "a\u2029b"]) {
      const diff = `diff --git a/${name} b/${name}
Binary files a/${name} and b/${name} differ`;
      assert.strictEqual(parse(diff)[0].binary, true);
    }
  });

  it("should distinguish Git binary patches from the next text diff", () => {
    const diff = `\
diff --git a/image.bin b/image.bin
new file mode 100644
index 0000000..f9e371f
GIT binary patch
literal 4
LcmZR\`ODzWg0*?Vp

literal 0
HcmV?d00001

diff --git a/notes b/notes
--- a/notes
+++ b/notes
@@ -1,2 +1,2 @@
 GIT binary patch
-old
+Binary files a/x and b/x differ\
`;
    const files = parse(diff);
    assert.strictEqual(files.length, 2);
    const [image, notes] = files;
    assert.strictEqual(image.binary, true);
    assert.strictEqual(image.new, true);
    assert.strictEqual(image.from, "/dev/null");
    assert.strictEqual(image.to, "image.bin");
    assert.strictEqual(image.chunks.length, 0);
    assert.strictEqual(image.additions, 0);
    assert.strictEqual(image.deletions, 0);
    assert.ok(!("binary" in notes));
    assert.strictEqual(notes.chunks.length, 1);
    assert.strictEqual(notes.additions, 1);
    assert.strictEqual(notes.deletions, 1);
  });

  it("should parse diff with new file mode line", () => {
    const diff = `\
diff --git a/test b/test
new file mode 100644
index 0000000..db81be4
--- /dev/null
+++ b/test
@@ -0,0 +1,2 @@
+line1
+line2\
`;
    const files = parse(diff);
    assert.strictEqual(files.length, 1);
    const file = files[0];
    assert.ok(file.new);
    assert.strictEqual(file.newMode, "100644");
    assert.strictEqual(file.from, "/dev/null");
    assert.strictEqual(file.to, "test");
    assert.strictEqual(file.chunks[0].content, "@@ -0,0 +1,2 @@");
    assert.strictEqual(file.chunks[0].changes.length, 2);
    assert.strictEqual(file.chunks[0].changes[0].content, "+line1");
    assert.strictEqual(file.chunks[0].changes[1].content, "+line2");
  });

  it("should parse diff with deleted file mode line", () => {
    const diff = `\
diff --git a/test b/test
deleted file mode 100644
index db81be4..0000000
--- b/test
+++ /dev/null
@@ -1,2 +0,0 @@
-line1
-line2\
`;
    const files = parse(diff);
    assert.strictEqual(files.length, 1);
    const file = files[0];
    assert.ok(file.deleted);
    assert.strictEqual(file.oldMode, "100644");
    assert.strictEqual(file.from, "test");
    assert.strictEqual(file.to, "/dev/null");
    assert.strictEqual(file.chunks[0].content, "@@ -1,2 +0,0 @@");
    assert.strictEqual(file.chunks[0].changes.length, 2);
    assert.strictEqual(file.chunks[0].changes[0].content, "-line1");
    assert.strictEqual(file.chunks[0].changes[1].content, "-line2");
  });

  it("should parse diff with old and new mode lines", () => {
    const diff = `\
diff --git a/file b/file
old mode 100644
new mode 100755
index 123..456
--- a/file
+++ b/file
@@ -1,2 +1,2 @@
- line1
+ line2\
`;
    const files = parse(diff);
    assert.strictEqual(files.length, 1);
    const file = files[0];
    assert.strictEqual(file.oldMode, "100644");
    assert.strictEqual(file.newMode, "100755");
    assert.strictEqual(file.from, "file");
    assert.strictEqual(file.to, "file");
    assert.strictEqual(file.deletions, 1);
    assert.strictEqual(file.additions, 1);
    assert.strictEqual(file.chunks.length, 1);
    const chunk = file.chunks[0];
    assert.strictEqual(chunk.content, "@@ -1,2 +1,2 @@");
    assert.strictEqual(chunk.changes.length, 2);
    assert.strictEqual(chunk.changes[0].content, "- line1");
    assert.strictEqual(chunk.changes[1].content, "+ line2");
  });

  it("should parse diff with single line files", () => {
    const diff = `\
diff --git a/file1 b/file1
deleted file mode 100644
index db81be4..0000000
--- b/file1
+++ /dev/null
@@ -1 +0,0 @@
-line1
diff --git a/file2 b/file2
new file mode 100644
index 0000000..db81be4
--- /dev/null
+++ b/file2
@@ -0,0 +1 @@
+line1\
`;
    const files = parse(diff);
    assert.strictEqual(files.length, 2);
    let file = files[0];
    assert.ok(file.deleted);
    assert.strictEqual(file.oldMode, "100644");
    assert.strictEqual(file.from, "file1");
    assert.strictEqual(file.to, "/dev/null");
    assert.strictEqual(file.chunks[0].content, "@@ -1 +0,0 @@");
    assert.strictEqual(file.chunks[0].changes.length, 1);
    assert.strictEqual(file.chunks[0].changes[0].content, "-line1");
    assert.strictEqual(file.chunks[0].changes[0].type, "del");
    file = files[1];
    assert.ok(file.new);
    assert.strictEqual(file.newMode, "100644");
    assert.strictEqual(file.from, "/dev/null");
    assert.strictEqual(file.to, "file2");
    assert.strictEqual(file.chunks[0].content, "@@ -0,0 +1 @@");
    assert.strictEqual(file.chunks[0].oldStart, 0);
    assert.strictEqual(file.chunks[0].oldLines, 0);
    assert.strictEqual(file.chunks[0].newStart, 1);
    assert.strictEqual(file.chunks[0].newLines, 1);
    assert.strictEqual(file.chunks[0].changes.length, 1);
    assert.strictEqual(file.chunks[0].changes[0].content, "+line1");
    assert.strictEqual(file.chunks[0].changes[0].type, "add");
  });

  it("should parse multiple files in diff", () => {
    const diff = `\
diff --git a/file1 b/file1
index 123..456 789
--- a/file1
+++ b/file1
@@ -1,1 +1,1 @@
- line1
+ line2
diff --git a/file2 b/file2
index 123..456 789
--- a/file2
+++ b/file2
@@ -1,1 +1,1 @@
- line1
+ line2\
`;
    const files = parse(diff);
    assert.strictEqual(files.length, 2);
    let file = files[0];
    assert.strictEqual(file.from, "file1");
    assert.strictEqual(file.to, "file1");
    assert.strictEqual(file.oldMode, "789");
    assert.strictEqual(file.newMode, "789");
    assert.strictEqual(file.chunks[0].content, "@@ -1,1 +1,1 @@");
    assert.strictEqual(file.chunks[0].changes.length, 2);
    assert.strictEqual(file.chunks[0].changes[0].content, "- line1");
    assert.strictEqual(file.chunks[0].changes[1].content, "+ line2");
    file = files[1];
    assert.strictEqual(file.from, "file2");
    assert.strictEqual(file.to, "file2");
    assert.strictEqual(file.oldMode, "789");
    assert.strictEqual(file.newMode, "789");
    assert.strictEqual(file.chunks[0].content, "@@ -1,1 +1,1 @@");
    assert.strictEqual(file.chunks[0].changes.length, 2);
    assert.strictEqual(file.chunks[0].changes[0].content, "- line1");
    assert.strictEqual(file.chunks[0].changes[1].content, "+ line2");
  });

  it("should parse diff with EOF flag", () => {
    const diff = `\
diff --git a/file1 b/file1
index 123..456 789
--- a/file1
+++ b/file1
@@ -1,1 +1,1 @@
- line1
\\ No newline at end of file
+ line2
\\ No newline at end of file
`;
    const files = parse(diff);
    assert.strictEqual(files.length, 1);
    const file = files[0];
    assert.strictEqual(file.from, "file1");
    assert.strictEqual(file.to, "file1");
    assert.strictEqual(file.oldMode, "789");
    assert.strictEqual(file.newMode, "789");
    const chunk = file.chunks[0];
    assert.strictEqual(chunk.content, "@@ -1,1 +1,1 @@");
    assert.strictEqual(chunk.changes.length, 4);
    assert.strictEqual(chunk.changes[0].content, "- line1");
    assert.strictEqual(chunk.changes[1].type, "del");
    assert.strictEqual(
      chunk.changes[1].content,
      "\\ No newline at end of file"
    );
    assert.strictEqual(chunk.changes[2].content, "+ line2");
    assert.strictEqual(chunk.changes[3].type, "add");
    assert.strictEqual(
      chunk.changes[3].content,
      "\\ No newline at end of file"
    );
  });

  it("should parse gnu sample diff", () => {
    const diff = `\
--- lao	2002-02-21 23:30:39.942229878 -0800
+++ tzu	2002-02-21 23:30:50.442260588 -0800
@@ -1,7 +1,6 @@
-The Way that can be told of is not the eternal Way;
-The name that can be named is not the eternal name.
 The Nameless is the origin of Heaven and Earth;
-The Named is the mother of all things.
+The named is the mother of all things.
+
 Therefore let there always be non-being,
	so we may see their subtlety,
 And let there always be being,
@@ -9,3 +8,6 @@
 The two are the same,
 But after they are produced,
	they have different names.
+They both may be called deep and profound.
+Deeper and more profound,
+The door of all subtleties!\
`;
    const files = parse(diff);
    assert.strictEqual(files.length, 1);
    const file = files[0];
    assert.strictEqual(file.from, "lao");
    assert.strictEqual(file.to, "tzu");
    assert.strictEqual(file.chunks.length, 2);
    const chunk0 = file.chunks[0];
    assert.strictEqual(chunk0.oldStart, 1);
    assert.strictEqual(chunk0.oldLines, 7);
    assert.strictEqual(chunk0.newStart, 1);
    assert.strictEqual(chunk0.newLines, 6);
    const chunk1 = file.chunks[1];
    assert.strictEqual(chunk1.oldStart, 9);
    assert.strictEqual(chunk1.oldLines, 3);
    assert.strictEqual(chunk1.newStart, 8);
    assert.strictEqual(chunk1.newLines, 6);
  });

  it("should parse hg diff output", () => {
    const diff = `\
diff -r 514fc757521e lib/parsers.coffee
--- a/lib/parsers.coffee	Thu Jul 09 00:56:36 2015 +0200
+++ b/lib/parsers.coffee	Fri Jul 10 16:23:43 2015 +0200
@@ -43,6 +43,9 @@
             files[file] = { added: added, deleted: deleted }
         files

+    diff: (out) ->
+        files = {}
+
 module.exports = Parsers

 module.exports.version = (out) ->\
`;
    const files = parse(diff);
    assert.strictEqual(files.length, 1);
    const file = files[0];
    assert.strictEqual(file.chunks[0].content, "@@ -43,6 +43,9 @@");
    assert.strictEqual(file.from, "lib/parsers.coffee");
    assert.strictEqual(file.to, "lib/parsers.coffee");
  });

  it("should parse svn diff output", () => {
    const diff = `\
Index: new.txt
===================================================================
--- new.txt	(revision 0)
+++ new.txt	(working copy)
@@ -0,0 +1 @@
+test
Index: text.txt
===================================================================
--- text.txt	(revision 6)
+++ text.txt	(working copy)
@@ -1,7 +1,5 @@
-This part of the
-document has stayed the
-same from version to
-version.  It shouldn't
+This is an important
+notice! It shouldn't
 be shown if it doesn't
 change.  Otherwise, that
 would not be helping to\
`;
    const files = parse(diff);
    assert.strictEqual(files.length, 2);
    const file = files[0];
    assert.strictEqual(file.from, "new.txt");
    assert.strictEqual(file.to, "new.txt");
    assert.strictEqual(file.chunks[0].changes.length, 1);
  });

  it("should parse GitHub API patch diff when listing files of a pull request", () => {
    const diff = `@@ -1 +1 @@
-hello world
+hello universe`;

    const files = parse(diff);
    assert.strictEqual(files.length, 1);
    const [file] = files;
    assert.strictEqual(file.chunks[0].content, "@@ -1 +1 @@");
    assert.strictEqual(file.from, undefined);
    assert.strictEqual(file.to, undefined);
    assert.strictEqual(file.oldMode, undefined);
    assert.strictEqual(file.newMode, undefined);
    assert.strictEqual(file.deletions, 1);
    assert.strictEqual(file.additions, 1);
    assert.strictEqual(file.chunks[0].oldStart, 1);
    assert.strictEqual(file.chunks[0].oldLines, 1);
    assert.strictEqual(file.chunks[0].newStart, 1);
    assert.strictEqual(file.chunks[0].newLines, 1);
    assert.strictEqual(file.chunks[0].changes.length, 2);
  });

  it("should parse file names for n new empty file", () => {
    const diff = `\
diff --git a/newFile.txt b/newFile.txt
new file mode 100644
index 0000000..e6a2e28\
`;
    const files = parse(diff);
    assert.strictEqual(files.length, 1);
    const file = files[0];
    assert.strictEqual(file.from, "/dev/null");
    assert.strictEqual(file.to, "newFile.txt");
    assert.strictEqual(file.newMode, "100644");
  });

  it("should parse file names for a deleted file", () => {
    const diff = `\
diff --git a/deletedFile.txt b/deletedFile.txt
deleted file mode 100644
index e6a2e28..0000000\
`;
    const files = parse(diff);
    assert.strictEqual(files.length, 1);
    const file = files[0];
    assert.strictEqual(file.from, "deletedFile.txt");
    assert.strictEqual(file.to, "/dev/null");
    assert.strictEqual(file.oldMode, "100644");
  });

  it("should parse rename diff with space in path with no changes", () => {
    const diff = `\
diff --git a/My Folder/File b/My Folder/a/File
similarity index 100%
rename from a/My Folder/File
rename to My Folder/a/File\
`;
    const files = parse(diff);
    assert.strictEqual(files.length, 1);
    const file = files[0];
    assert.strictEqual(file.from, "My Folder/File");
    assert.strictEqual(file.to, "My Folder/a/File");
    assert.strictEqual(file.chunks.length, 0);
  });

  it("should parse rename diff with space in path with changes", () => {
    const diff = `\
diff --git a/My Folder/File b/My Folder/a/File
similarity index 100%
rename from a/My Folder/File
rename to My Folder/a/File
@@ -1,2 +1,2 @@
- line1
+ line2\
`;
    const files = parse(diff);
    assert.strictEqual(files.length, 1);
    const file = files[0];
    assert.strictEqual(file.from, "My Folder/File");
    assert.strictEqual(file.to, "My Folder/a/File");
    assert.strictEqual(file.chunks.length, 1);
    const chunk = file.chunks[0];
    assert.strictEqual(chunk.content, "@@ -1,2 +1,2 @@");
    assert.strictEqual(chunk.changes.length, 2);
    assert.strictEqual(chunk.changes[0].content, "- line1");
    assert.strictEqual(chunk.changes[1].content, "+ line2");
  });

  it("should parse diff with single line quote escaped file names", () => {
    const diff = `
diff --git "a/file \\"space\\"" "b/file \\"space\\""
index 9daeafb..88bd214 100644
--- "a/file \\"space\\""  
+++ "b/file \\"space\\""  
@@ -1 +1 @@
-test
+test\n1234
`;
    const files = parse(diff);
    assert.strictEqual(files.length, 1);
    const [file] = files;
    assert.strictEqual(file.from, 'file "space"');
    assert.strictEqual(file.to, 'file "space"');
    assert.strictEqual(file.oldMode, "100644");
    assert.strictEqual(file.newMode, "100644");
  });

  it("should decode non-ASCII file names that git quotes", () => {
    const diff = String.raw`diff --git "a/\327\251\327\234\327\225\327\235.txt" "b/\327\251\327\234\327\225\327\235.txt"
index 422c2b7..0f7bc76 100644
--- "a/\327\251\327\234\327\225\327\235.txt"
+++ "b/\327\251\327\234\327\225\327\235.txt"
@@ -1 +1 @@
-a
+b
diff --git a/cafe.txt "b/caf\303\251.txt"
similarity index 100%
rename from cafe.txt
rename to "caf\303\251.txt"`;
    const files = parse(diff);
    assert.strictEqual(files.length, 2);
    const [edited, renamed] = files;
    assert.strictEqual(edited.from, "\u05e9\u05dc\u05d5\u05dd.txt");
    assert.strictEqual(edited.to, "\u05e9\u05dc\u05d5\u05dd.txt");
    assert.strictEqual(renamed.from, "cafe.txt");
    assert.strictEqual(renamed.to, "caf\u00e9.txt");
  });

  it("should decode every escape in quoted file names", () => {
    const names = [
      [String.raw`a\"b\\c`, 'a"b\\c'],
      [String.raw`\a\b\t\n\v\f\r\001\177`, "\x07\b\t\n\v\f\r\x01\x7f"],
      [String.raw`back\\303\\251slash`, String.raw`back\303\251slash`],
      [String.raw`\327\251 \360\237\230\200`, "\u05e9 \u{1f600}"],
      ['caf\u00e9\\"', 'caf\u00e9"'],
      [String.raw`100% \327\251%41`, "100% \u05e9%41"],
      // A Latin-1 name can't be decoded, so it stays as git wrote it.
      [String.raw`caf\351\t`, String.raw`caf\351\t`],
    ];
    for (const [quoted, name] of names) {
      const header = `diff --git "a/${quoted}" "b/${quoted}"`;
      const [modeChange] = parse(`${header}\nold mode 100644\nnew mode 100755`);
      assert.strictEqual(modeChange.from, name);
      assert.strictEqual(modeChange.to, name);
      const [edit] = parse(`--- "a/${quoted}"\n+++ "b/${quoted}"`);
      assert.strictEqual(edit.from, name);
      assert.strictEqual(edit.to, name);
    }
  });

  it("should keep backslashes in file names without double quotes", () => {
    const name = String.raw`src\new.txt`;
    for (const diff of [
      `diff -u a/${name} b/${name}`,
      `--- a/${name}\n+++ b/${name}`,
      `diff -u 'a/${name}' 'b/${name}'`,
      `--- 'a/${name}'\n+++ 'b/${name}'`,
    ]) {
      const [file] = parse(diff);
      assert.strictEqual(file.from, name);
      assert.strictEqual(file.to, name);
    }
  });

  it("should parse files with additional '-' and '+'", () => {
    const diff = `\
diff --git a/file1 b/file1
index 123..456 789
--- a/file1
+++ b/file1
@@ -1,2 +1,1 @@
- line11
--- line12
+ line21
diff --git a/file2 b/file2
index 123..456 789
--- a/file2
+++ b/file2
@@ -1,2 +1,1 @@
- line11
+++ line21
+ line22\
`;
    const files = parse(diff);
    assert.strictEqual(files.length, 2);
    const [file1, file2] = files;

    assert.strictEqual(file1.from, `file1`);
    assert.strictEqual(file1.to, `file1`);
    assert.strictEqual(file1.oldMode, "789");
    assert.strictEqual(file1.newMode, "789");
    assert.strictEqual(file1.chunks[0].changes.length, 3);

    assert.strictEqual(file2.from, `file2`);
    assert.strictEqual(file2.to, `file2`);
    assert.strictEqual(file2.oldMode, "789");
    assert.strictEqual(file2.newMode, "789");
    assert.strictEqual(file2.chunks[0].changes.length, 3);
  });

  describe("empty context lines (suppressBlankEmpty)", () => {
    it("should parse empty context line between del and add", () => {
      // Simulates diff.suppressBlankEmpty=true: blank context line has no leading space
      const diff = `\
diff --git a/file b/file
index 123..456 789
--- a/file
+++ b/file
@@ -1,3 +1,3 @@
-old line
+new line

 keep this\
`;
      const files = parse(diff);
      assert.strictEqual(files.length, 1);
      const chunk = files[0].chunks[0];
      assert.strictEqual(chunk.changes.length, 4);
      assert.strictEqual(chunk.changes[0].type, "del");
      assert.strictEqual(chunk.changes[1].type, "add");
      assert.strictEqual(chunk.changes[2].type, "normal");
      assert.strictEqual(chunk.changes[2].content, "");
      assert.strictEqual((chunk.changes[2] as parse.NormalChange).ln1, 2);
      assert.strictEqual((chunk.changes[2] as parse.NormalChange).ln2, 2);
      assert.strictEqual(chunk.changes[3].type, "normal");
      assert.strictEqual(chunk.changes[3].content, " keep this");
    });

    it("should parse empty context line at start of hunk", () => {
      const diff = `\
diff --git a/file b/file
index 123..456 789
--- a/file
+++ b/file
@@ -1,2 +1,2 @@

-old
+new\
`;
      const files = parse(diff);
      assert.strictEqual(files.length, 1);
      const chunk = files[0].chunks[0];
      assert.strictEqual(chunk.changes.length, 3);
      assert.strictEqual(chunk.changes[0].type, "normal");
      assert.strictEqual(chunk.changes[0].content, "");
      assert.strictEqual(chunk.changes[1].type, "del");
      assert.strictEqual(chunk.changes[2].type, "add");
    });

    it("should parse empty context line at end of hunk", () => {
      const diff = `\
diff --git a/file b/file
index 123..456 789
--- a/file
+++ b/file
@@ -1,2 +1,2 @@
-old
+new
\
`;
      const files = parse(diff);
      assert.strictEqual(files.length, 1);
      const chunk = files[0].chunks[0];
      assert.strictEqual(chunk.changes.length, 3);
      assert.strictEqual(chunk.changes[0].type, "del");
      assert.strictEqual(chunk.changes[1].type, "add");
      assert.strictEqual(chunk.changes[2].type, "normal");
      assert.strictEqual(chunk.changes[2].content, "");
    });

    it("should parse multiple consecutive empty context lines", () => {
      const diff = `\
diff --git a/file b/file
index 123..456 789
--- a/file
+++ b/file
@@ -1,4 +1,4 @@
-old
+new


 keep\
`;
      const files = parse(diff);
      assert.strictEqual(files.length, 1);
      const chunk = files[0].chunks[0];
      assert.strictEqual(chunk.changes.length, 5);
      assert.strictEqual(chunk.changes[0].type, "del");
      assert.strictEqual(chunk.changes[1].type, "add");
      assert.strictEqual(chunk.changes[2].type, "normal");
      assert.strictEqual(chunk.changes[2].content, "");
      assert.strictEqual(chunk.changes[3].type, "normal");
      assert.strictEqual(chunk.changes[3].content, "");
      assert.strictEqual(chunk.changes[4].type, "normal");
    });

    it("should not lose second hunk when first has empty context line", () => {
      const diff = `\
diff --git a/file b/file
index 123..456 789
--- a/file
+++ b/file
@@ -1,2 +1,2 @@
-old1
+new1

@@ -10,1 +10,1 @@
-old2
+new2\
`;
      const files = parse(diff);
      assert.strictEqual(files.length, 1);
      assert.strictEqual(files[0].chunks.length, 2);
      const chunk0 = files[0].chunks[0];
      assert.strictEqual(chunk0.changes.length, 3);
      assert.strictEqual(chunk0.changes[2].type, "normal");
      assert.strictEqual(chunk0.changes[2].content, "");
      const chunk1 = files[0].chunks[1];
      assert.strictEqual(chunk1.oldStart, 10);
      assert.strictEqual(chunk1.changes.length, 2);
      assert.strictEqual(chunk1.changes[0].type, "del");
      assert.strictEqual(chunk1.changes[1].type, "add");
    });

    it("should not lose second file when first has empty context line", () => {
      const diff = `\
diff --git a/file1 b/file1
index 123..456 789
--- a/file1
+++ b/file1
@@ -1,2 +1,2 @@
-old
+new

diff --git a/file2 b/file2
index 123..456 789
--- a/file2
+++ b/file2
@@ -1,1 +1,1 @@
-old2
+new2\
`;
      const files = parse(diff);
      assert.strictEqual(files.length, 2);
      assert.strictEqual(files[0].from, "file1");
      assert.strictEqual(files[0].chunks[0].changes.length, 3);
      assert.strictEqual(files[1].from, "file2");
      assert.strictEqual(files[1].chunks[0].changes.length, 2);
    });

    it("should still parse normal context lines with leading space", () => {
      // Regression guard: standard context lines (with leading space) must still work
      const diff = `\
diff --git a/file b/file
index 123..456 789
--- a/file
+++ b/file
@@ -1,3 +1,3 @@
 context before
-old
+new
 context after\
`;
      const files = parse(diff);
      assert.strictEqual(files.length, 1);
      const chunk = files[0].chunks[0];
      assert.strictEqual(chunk.changes.length, 4);
      assert.strictEqual(chunk.changes[0].type, "normal");
      assert.strictEqual(chunk.changes[0].content, " context before");
      assert.strictEqual(chunk.changes[1].type, "del");
      assert.strictEqual(chunk.changes[2].type, "add");
      assert.strictEqual(chunk.changes[3].type, "normal");
      assert.strictEqual(chunk.changes[3].content, " context after");
    });
  });

  describe("hunk header parsing", () => {
    it("should parse hunk header ranges with and without line counts", () => {
      const cases = [
        ["@@ -1,2 +3,4 @@", [1, 2, 3, 4]],
        ["@@ -1 +1 @@", [1, 1, 1, 1]],
        ["@@ -5 +5,2 @@", [5, 1, 5, 2]],
        ["@@ -12,3 +34 @@", [12, 3, 34, 1]],
      ];
      for (const [header, [oldStart, oldLines, newStart, newLines]] of cases) {
        const [chunk] = parse(`--- a/file\n+++ b/file\n${header}\n`)[0].chunks;
        assert.partialDeepStrictEqual(chunk, {
          content: header,
          oldStart,
          oldLines,
          newStart,
          newLines,
        });
      }
    });

    it("should not hang on a malformed hunk header (ReDoS)", () => {
      // The old pattern backtracked cubically on long digit runs when the
      // closing " @@" was missing (~4 KB took ~20 s).
      const digits = "0".repeat(5000);
      const start = Date.now();
      const files = parse(`@@ -${digits} +${digits}`);
      assert.ok(Date.now() - start < 500);
      assert.deepStrictEqual(
        files.flatMap((file) => file.chunks),
        []
      );
    });
  });

  describe("malformed diff header", () => {
    it("should not hang on a long run of a/ with no b/ token (ReDoS)", () => {
      // fileNameDiffRegex backtracked quadratically on a `diff` header line
      // that is `a/` repeated with no closing ` b/` (~64 KB took ~2.3 s).
      const header = `diff --git ${"a/".repeat(50000)}`;
      const start = Date.now();
      const files = parse(header);
      assert.ok(Date.now() - start < 500);
      assert.strictEqual(files.length, 1);
    });

    it("should not hang on many moderately long header lines (ReDoS)", () => {
      // Each line is under 4 KB, so a per-line length cap would not help.
      const header = `diff --git ${"a/".repeat(2000)}`;
      const start = Date.now();
      const files = parse(Array(512).fill(header).join("\n"));
      assert.ok(Date.now() - start < 500);
      assert.strictEqual(files.length, 512);
    });

    it("should not hang on a hunk header without a file header (ReDoS)", () => {
      const start = Date.now();
      const files = parse(`@@ -1 +1 @@ ${"a/".repeat(50000)}`);
      assert.ok(Date.now() - start < 500);
      assert.strictEqual(files.length, 1);
    });

    it("should parse file names from a very long header", () => {
      const path = `${"dir/".repeat(2000)}image.png`;
      const [file] = parse(
        `diff --git a/${path} b/${path}\nBinary files differ`
      );
      assert.strictEqual(file.from, path);
      assert.strictEqual(file.to, path);
    });

    it("should parse file names from a header with a CRLF line ending", () => {
      const [file] = parse("diff --git a/old.png b/new.png\r\n");
      assert.strictEqual(file.from, "old.png");
      assert.strictEqual(file.to, "new.png");
    });

    it("should not hang on a malformed binary summary (ReDoS)", () => {
      const summary = `Binary files ${" and ".repeat(50000)}`;
      const start = Date.now();
      const [file] = parse(`diff --git a/x b/x\n${summary}`);
      assert.ok(Date.now() - start < 500);
      assert.ok(!("binary" in file));
    });

    it("still parses a normal git header", () => {
      const files = parse("diff --git a/file b/file\n--- a/file\n+++ b/file");
      assert.strictEqual(files[0].from, "file");
      assert.strictEqual(files[0].to, "file");
    });
  });
});
