; PiTTy semantic colors for fenced code.
(string_literal) @string
(char_literal) @string
(system_lib_string) @string
(number_literal) @number
(true) @constant.builtin
(false) @constant.builtin
(null) @constant.builtin
(comment) @comment
(primitive_type) @type
(type_identifier) @type
(field_identifier) @property
(function_declarator declarator: (identifier) @function)
(call_expression function: (identifier) @function)
(preproc_directive) @keyword
["typedef" "extern" "signed" "unsigned" "long" "short" "static" "auto" "register" "inline" "const" "volatile" "restrict" "enum" "struct" "union" "if" "else" "switch" "case" "default" "while" "do" "for" "return" "break" "continue" "goto" "sizeof"] @keyword
