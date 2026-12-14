; PiTTy semantic colors for fenced code.
(string_literal) @string
(raw_string_literal) @string
(char_literal) @string
(integer_literal) @number
(float_literal) @number
(boolean_literal) @constant.builtin
(line_comment) @comment
(block_comment) @comment
(primitive_type) @type
(type_identifier) @type
(field_identifier) @property
(function_item name: (identifier) @function)
(call_expression function: (identifier) @function)
["as" "async" "await" "break" "const" "continue" "default" "enum" "fn" "for" "if" "impl" "let" "loop" "match" "mod" "pub" "return" "static" "struct" "trait" "type" "union" "unsafe" "use" "where" "while" "extern" "ref" "else" "in" "dyn" "yield" "move"] @keyword
