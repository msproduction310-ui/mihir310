import fs from "node:fs";
import path from "node:path";
import convert from "node-html-to-jsx";

const projectDir = "F:/Msproduction Final Website/nodejs-website";
const originalDir = "F:/Msproduction Final Website";
const voidTags = /<(area|base|br|col|embed|hr|img|input|link|meta|param|source|track|wbr)\b([^>]*)>/gi;
const properties = [
  [/\bnovalidate\b/g, "noValidate"],
  [/\ballowfullscreen\b/g, "allowFullScreen"],
  [/\bplaysinline\b/g, "playsInline"],
  [/\breferrerpolicy\b/g, "referrerPolicy"],
  [/\btabindex\b/g, "tabIndex"],
  [/\bmaxlength\b/g, "maxLength"],
  [/\bminlength\b/g, "minLength"],
  [/\breadonly\b/g, "readOnly"],
  [/\bautoplay\b/g, "autoPlay"],
  [/\bframeborder\b/g, "frameBorder"],
  [/\bcrossorigin\b/g, "crossOrigin"],
  [/\bstroke-width\b/g, "strokeWidth"],
  [/\bstroke-linecap\b/g, "strokeLinecap"],
  [/\bstroke-linejoin\b/g, "strokeLinejoin"],
  [/\bfill-rule\b/g, "fillRule"]
];

function bodyContent(filePath) {
  const source = fs.readFileSync(filePath, "utf8");
  const body = source.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);
  if (!body) throw new Error("No body found in " + filePath);
  let jsx = convert(body[1].replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "").replace(/<!--[\s\S]*?-->/g, "")).trim();
  jsx = jsx.replace(/^<div>/, "").replace(/<\/div>$/, "");
  jsx = jsx.replace(voidTags, (_tag, name, attributes) => "<" + name + attributes.replace(/\s*\/\s*$/, "") + " />");
  for (const [pattern, replacement] of properties) jsx = jsx.replace(pattern, replacement);
  return jsx.replace(/onClick="location\.reload\(\)"/g, "onClick={() => window.location.reload()}");
}

const pages = [
  { source: "index.html", file: "HomePage.tsx", name: "HomePage", wrapper: '<div data-home>', scripts: ["/assets/js/common.js", "/assets/js/main.js"], setup: 'document.body.setAttribute("data-home", "");', cleanup: 'document.body.removeAttribute("data-home");' },
  { source: "portfolio.html", file: "PortfolioPage.tsx", name: "PortfolioPage", wrapper: "<div>", scripts: ["/assets/js/common.js", "/assets/js/portfolio.js"], setup: 'document.body.removeAttribute("data-home");', cleanup: "" },
  { source: "admin/index.html", file: "AdminPage.tsx", name: "AdminPage", wrapper: '<div className="admin">', scripts: ["/assets/js/common.js", "/admin/admin-api.js", "/admin/admin.js"], setup: 'document.body.classList.add("admin");', cleanup: 'document.body.classList.remove("admin");' }
];

for (const page of pages) {
  const markup = bodyContent(path.join(originalDir, page.source));
  const content = `import { useEffect } from "react";
import { loadLegacyScripts } from "./legacy";

export default function ${page.name}() {
  useEffect(() => {
    ${page.setup}
    void loadLegacyScripts(${JSON.stringify(page.scripts)});
    return () => { ${page.cleanup} };
  }, []);

  return (
    ${page.wrapper}
${markup.split("\n").map((line) => "      " + line).join("\n")}
    </div>
  );
}
`;
  fs.writeFileSync(path.join(projectDir, "src", page.file), content, "utf8");
}
