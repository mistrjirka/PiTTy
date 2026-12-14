; PiTTy semantic colors for fenced code.
(string_literal) @string
(char_literal) @string
(system_lib_string) @string
(raw_string_literal) @string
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
["typedef" "extern" "signed" "unsigned" "long" "short" "static" "register" "inline" "const" "constexpr" "volatile" "mutable" "enum" "class" "struct" "union" "if" "else" "switch" "case" "default" "while" "do" "for" "return" "break" "continue" "goto" "sizeof" "decltype" "final" "override" "virtual" "explicit" "typename" "template" "operator" "try" "delete" "friend" "public" "private" "protected" "noexcept" "throw" "namespace" "using" "concept" "catch" "new" "requires"] @keyword
