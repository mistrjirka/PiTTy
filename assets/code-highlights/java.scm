; PiTTy semantic colors for fenced code.
(string_literal) @string
(character_literal) @string
(decimal_integer_literal) @number
(hex_integer_literal) @number
(octal_integer_literal) @number
(binary_integer_literal) @number
(decimal_floating_point_literal) @number
(hex_floating_point_literal) @number
(true) @constant.builtin
(false) @constant.builtin
(null_literal) @constant.builtin
(line_comment) @comment
(block_comment) @comment
(type_identifier) @type
(integral_type) @type
(floating_point_type) @type
(boolean_type) @type
(void_type) @type
(method_declaration name: (identifier) @function)
(method_invocation name: (identifier) @function)
["instanceof" "final" "new" "class" "extends" "switch" "case" "default" "assert" "do" "while" "break" "continue" "return" "yield" "synchronized" "throw" "try" "catch" "finally" "if" "else" "for" "package" "import" "enum" "public" "protected" "private" "abstract" "static" "native" "transient" "volatile" "implements" "interface" "throws"] @keyword
