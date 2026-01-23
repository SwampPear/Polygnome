const KEYWORDS = [
  "const",
  "let",
  "var",
  "function",
  "return",
  "if",
  "else",
  "for",
  "while",
  "do",
  "switch",
  "case",
  "break",
  "continue",
  "class",
  "new",
  "import",
  "from",
  "export",
  "default",
  "extends",
  "implements",
  "interface",
  "public",
  "private",
  "protected",
  "async",
  "await",
  "try",
  "catch",
  "finally",
  "throw",
  "yield",
  "def",
  "self",
  "lambda",
  "package",
  "func",
  "struct",
  "type",
  "map",
  "make",
  "chan",
  "select",
  "defer",
  "go",
  "trait",
  "impl",
  "mut",
  "ref",
  "match",
  "enum",
  "use",
  "mod",
  "where",
  "true",
  "false",
  "null",
  "undefined",
  "nil",
  "None"
]

const KEYWORD_SET = new Set(KEYWORDS)
const KEYWORD_PATTERN = KEYWORDS.join("|")

const TOKEN_REGEX = new RegExp(
  [
    "/\\*[\\s\\S]*?\\*/",
    "//[^\\n]*",
    "#[^\\n]*",
    "\"(?:\\\\.|[^\"\\\\])*\"",
    "'(?:\\\\.|[^'\\\\])*'",
    "`(?:\\\\.|[^`\\\\])*`",
    "\\b\\d+(?:\\.\\d+)?\\b",
    `\\b(?:${KEYWORD_PATTERN})\\b`
  ].join("|"),
  "g"
)

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&#39;")

export const highlightCode = (code: string) => {
  let output = ""
  let lastIndex = 0
  let match: RegExpExecArray | null

  TOKEN_REGEX.lastIndex = 0

  while((match = TOKEN_REGEX.exec(code))) {
    const token = match[0]
    const start = match.index

    output += escapeHtml(code.slice(lastIndex, start))

    let className = ""
    if(token.startsWith("/*") || token.startsWith("//") || token.startsWith("#")) {
      className = "comment"
    } else if(token.startsWith("\"") || token.startsWith("'") || token.startsWith("`")) {
      className = "string"
    } else if(/^\d/.test(token)) {
      className = "number"
    } else if(KEYWORD_SET.has(token)) {
      className = "keyword"
    }

    if(className) {
      output += `<span class=\"token ${className}\">${escapeHtml(token)}</span>`
    } else {
      output += escapeHtml(token)
    }

    lastIndex = start + token.length
  }

  output += escapeHtml(code.slice(lastIndex))
  return output
}
