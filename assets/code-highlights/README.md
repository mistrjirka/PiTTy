# Code fence highlighting

The .scm queries are PiTTy's semantic highlight rules. The WASM grammars
are loaded on demand by OpenTUI's existing Tree-sitter worker.
Most grammars come from the pinned tree-sitter-wasms npm package.
The YAML parser from that bundle is incompatible with the current worker;
the replacement is the unmodified tree-sitter-yaml.wasm from
@tree-sitter-grammars/tree-sitter-yaml 0.7.1 (MIT, license alongside it).

Source: https://registry.npmjs.org/@tree-sitter-grammars/tree-sitter-yaml/-/tree-sitter-yaml-0.7.1.tgz
e752dc21c3591df9b45692fe417d101f45d1828c28c44d79005f4066dc7e4e91  assets/code-highlights/tree-sitter-yaml.wasm
