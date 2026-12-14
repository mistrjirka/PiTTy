import { addDefaultParsers, type FiletypeParserOptions } from "@opentui/core";
import * as path from "node:path";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

let registered = false;

const extraLanguages = [
  ["json", ["jsonc"]],
  ["python", ["py", "python3"]],
  ["bash", ["sh", "shell", "zsh"]],
  ["c", ["h"]],
  ["cpp", ["c++", "cc", "cxx", "cuda", "cu", "hpp"]],
  ["rust", ["rs"]],
  ["go", ["golang"]],
  ["yaml", ["yml"]],
  ["toml", []],
  ["html", ["htm"]],
  ["css", []],
  ["java", []],
  ["lua", []],
] as const;

function extraParsers(): FiletypeParserOptions[] {
  const wasmDir = path.join(path.dirname(fileURLToPath(import.meta.resolve("tree-sitter-wasms/package.json"))), "out");
  // Source execution and the built dist/index.js use different directory depths.
  const sourceAssets = path.resolve(import.meta.dir, "../../assets/code-highlights");
  const queries = existsSync(sourceAssets) ? sourceAssets : path.resolve(import.meta.dir, "../assets/code-highlights");
  return extraLanguages.map(([filetype, aliases]) => ({
    filetype, aliases: [...aliases],
    wasm: path.join(filetype === "yaml" ? queries : wasmDir, `tree-sitter-${filetype}.wasm`),
    queries: { highlights: [path.join(queries, `${filetype}.scm`)] },
  }));
}

/** Register local grammars for Markdown and common code fences. Loaded lazily by OpenTUI. */
export function registerBundledParsers(): void {
  if (registered) return;
  registered = true;

  const coreEntry = fileURLToPath(import.meta.resolve("@opentui/core"));
  const assets = path.join(path.dirname(coreEntry), "assets");
  const file = (...parts: string[]) => path.join(assets, ...parts);

  const parsers: FiletypeParserOptions[] = [
    {
      filetype: "javascript",
      aliases: ["javascriptreact"],
      wasm: file("javascript", "tree-sitter-javascript.wasm"),
      queries: { highlights: [file("javascript", "highlights.scm")] },
    },
    {
      filetype: "typescript",
      aliases: ["ts"],
      wasm: file("typescript", "tree-sitter-typescript.wasm"),
      queries: { highlights: [file("typescript", "highlights.scm")] },
    },
    {
      filetype: "typescriptreact",
      aliases: ["tsx"],
      wasm: file("typescriptreact", "tree-sitter-tsx.wasm"),
      queries: { highlights: [file("typescriptreact", "highlights.scm")] },
    },
    {
      filetype: "zig",
      wasm: file("zig", "tree-sitter-zig.wasm"),
      queries: { highlights: [file("zig", "highlights.scm")] },
    },
    {
      filetype: "markdown",
      wasm: file("markdown", "tree-sitter-markdown.wasm"),
      queries: {
        highlights: [file("markdown", "highlights.scm")],
        injections: [file("markdown", "injections.scm")],
      },
      injectionMapping: {
        nodeTypes: { inline: "markdown_inline", pipe_table_cell: "markdown_inline" },
        infoStringMap: {
          javascript: "javascript",
          js: "javascript",
          jsx: "javascriptreact",
          javascriptreact: "javascriptreact",
          typescript: "typescript",
          ts: "typescript",
          tsx: "typescriptreact",
          typescriptreact: "typescriptreact",
          markdown: "markdown",
          md: "markdown",
          ...Object.fromEntries(extraLanguages.flatMap(([lang, aliases]) => [[lang, lang], ...aliases.map(alias => [alias, lang])])),
        },
      },
    },
    {
      filetype: "markdown_inline",
      wasm: file("markdown_inline", "tree-sitter-markdown_inline.wasm"),
      queries: { highlights: [file("markdown_inline", "highlights.scm")] },
    },
  ];

  addDefaultParsers([...parsers, ...extraParsers()]);
}
