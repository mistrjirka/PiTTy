; PiTTy semantic colors for fenced code.
(string) @string
(integer) @number
(float) @number
(true) @constant.builtin
(false) @constant.builtin
(none) @constant.builtin
(comment) @comment
(type) @type
(function_definition name: (identifier) @function)
(class_definition name: (identifier) @type)
(call function: (identifier) @function)
(attribute attribute: (identifier) @property)
["import" "from" "as" "assert" "return" "del" "raise" "pass" "break" "continue" "if" "elif" "else" "match" "case" "async" "for" "in" "while" "try" "except" "finally" "with" "def" "global" "nonlocal" "class" "not" "and" "or" "is" "lambda" "yield" "await"] @keyword
