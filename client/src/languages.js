import hljs from "highlight.js/lib/core";
import javascript from "highlight.js/lib/languages/javascript";
import python from "highlight.js/lib/languages/python";
import cpp from "highlight.js/lib/languages/cpp";
import java from "highlight.js/lib/languages/java";
import json from "highlight.js/lib/languages/json";
import sql from "highlight.js/lib/languages/sql";
import bash from "highlight.js/lib/languages/bash";
import xml from "highlight.js/lib/languages/xml";
import css from "highlight.js/lib/languages/css";
import "highlight.js/styles/github-dark.css";

Object.entries({ javascript, python, cpp, java, json, sql, bash, xml, css }).forEach(([name, def]) =>
  hljs.registerLanguage(name, def)
);

export const LANGS = [
  ["plaintext", "Plain text"], ["javascript", "JavaScript"], ["python", "Python"], ["cpp", "C++"],
  ["java", "Java"], ["json", "JSON"], ["sql", "SQL"], ["bash", "Bash"], ["xml", "HTML"], ["css", "CSS"],
];

// highlight.js escapes the text and only adds its own <span> tags, so the result is safe to insert.
export function highlight(text, lang) {
  if (!hljs.getLanguage(lang) || text.length > 100_000) return null;
  return hljs.highlight(text, { language: lang }).value;
}
