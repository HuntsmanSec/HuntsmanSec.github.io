/* KQL syntax highlighting for ```kql code blocks.
   GitHub Pages' highlighter (Rouge) has no KQL lexer, so blocks arrive as plain text.
   Colours follow the dark query editor in Defender XDR advanced hunting and Sentinel. */
(function () {
  var KEYWORDS = [
    "let", "where", "project", "project-away", "project-rename", "project-reorder", "extend",
    "summarize", "by", "join", "kind", "on", "union", "sort", "order", "asc", "desc", "top",
    "take", "limit", "distinct", "count", "as", "invoke", "evaluate", "parse", "mv-expand",
    "make-series", "render", "lookup", "search", "find", "range", "materialize", "datatable",
    "and", "or", "not", "in", "!in", "in~", "!in~", "has", "!has", "has_any", "has_all",
    "has_cs", "contains", "!contains", "contains_cs", "startswith", "endswith", "matches",
    "regex", "between", "inner", "leftouter", "rightouter", "fullouter", "leftanti",
    "rightanti", "leftsemi", "rightsemi", "innerunique", "true", "false", "null", "with"
  ];
  var FUNCTIONS = [
    "ago", "now", "datetime", "timespan", "bin", "count", "countif", "dcount", "dcountif",
    "sum", "sumif", "avg", "min", "max", "arg_max", "arg_min", "make_set", "make_list",
    "make_bag", "strcat", "strcat_array", "tostring", "toint", "tolong", "todouble", "tolower",
    "toupper", "split", "extract", "extract_all", "parse_json", "parse_url", "case", "iff",
    "iif", "isempty", "isnotempty", "isnull", "isnotnull", "strlen", "substring", "replace",
    "replace_string", "trim", "format_datetime", "startofday", "endofday", "array_length",
    "set_union", "pack", "pack_array", "bag_pack", "coalesce", "hash", "base64_decode_tostring",
    "dynamic", "toscalar", "column_ifexists", "row_number", "prev", "next"
  ];
  var kw = new Set(KEYWORDS), fn = new Set(FUNCTIONS);
  var TOKEN = /(\/\/[^\n]*)|(@"(?:[^"]|"")*"|@'(?:[^']|'')*'|"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')|(\b\d+(?:\.\d+)?(?:d|h|m|s|ms|tick)?\b)|(!?[A-Za-z_][A-Za-z0-9_\-]*~?)|(==|=~|!=|!~|<=|>=|\||[=<>+\-*\/%,;()[\]{}.])/g;

  function esc(s) {
    return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function span(cls, text) {
    return '<span class="kql-' + cls + '">' + esc(text) + "</span>";
  }

  function highlight(src) {
    var out = "", last = 0, m;
    TOKEN.lastIndex = 0;
    while ((m = TOKEN.exec(src))) {
      out += esc(src.slice(last, m.index));
      var t = m[0];
      if (m[1]) out += span("comment", t);
      else if (m[2]) out += span("string", t);
      else if (m[3]) out += span("number", t);
      else if (m[4]) {
        var lower = t.toLowerCase();
        var after = src.slice(TOKEN.lastIndex).match(/^\s*\(/);
        if (after && fn.has(lower)) out += span("function", t);
        else if (kw.has(lower)) out += span("keyword", t);
        else if (after) out += span("function", t);
        else if (/^[A-Z][a-z]+[A-Za-z]*(Events|Info|Logs?|Alerts?|Table)$/.test(t) || /^(SecurityEvent|SigninLogs|AuditLogs|Syslog|CommonSecurityLog|OfficeActivity|EmailEvents|AlertInfo|AlertEvidence)$/.test(t)) out += span("table", t);
        else out += span("ident", t);
      } else out += span("punct", t);
      last = TOKEN.lastIndex;
    }
    return out + esc(src.slice(last));
  }

  function run() {
    var blocks = document.querySelectorAll(".language-kql pre code, code.language-kql");
    Array.prototype.forEach.call(blocks, function (code) {
      if (code.dataset.kql) return;
      code.innerHTML = highlight(code.textContent);
      code.dataset.kql = "1";
      var wrap = code.closest(".language-kql") || code.parentNode;
      wrap.classList.add("kql-block");
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", run);
  else run();
})();
