; JSON keys and string values have disjoint captures, so they receive different colors.
(pair key: (string) @property)
(pair value: (string) @string)
(array (string) @string)
(document (string) @string)
(number) @number
[(true) (false) (null)] @constant.builtin
(comment) @comment
(escape_sequence) @escape
["{" "}" "[" "]" ":" ","] @punctuation
