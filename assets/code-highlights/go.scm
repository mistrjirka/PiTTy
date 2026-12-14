; PiTTy semantic colors for fenced code.
(raw_string_literal) @string
(interpreted_string_literal) @string
(rune_literal) @string
(int_literal) @number
(float_literal) @number
(imaginary_literal) @number
(true) @constant.builtin
(false) @constant.builtin
(nil) @constant.builtin
(comment) @comment
(type_identifier) @type
(field_identifier) @property
(function_declaration name: (identifier) @function)
(call_expression function: (identifier) @function)
["package" "import" "const" "var" "func" "type" "struct" "interface" "map" "chan" "fallthrough" "break" "continue" "goto" "return" "go" "defer" "if" "else" "for" "range" "switch" "case" "default" "select"] @keyword
