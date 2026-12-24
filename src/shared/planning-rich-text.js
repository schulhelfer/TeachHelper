import { isAllowedPlanningNoteLink, normalizePlanningNoteText, tokenizePlanningNoteLinks } from "./planning-note-links.js";

export const PLANNING_RICH_TEXT_VERSION = 1;
const PLANNING_RICH_TEXT_SIZES = [12, 14, 16, 18, 22];
export const PLANNING_RICH_TEXT_COLORS = Object.freeze({
  navy: "#1e3a8a",
  blue: "#1d4ed8",
  sky: "#0284c7",
  cyan: "#0891b2",
  teal: "#0f766e",
  emerald: "#047857",
  lime: "#4d7c0f",
  amber: "#a16207",
  red: "#b91c1c",
  rose: "#be123c",
  pink: "#db2777",
  green: "#16a34a",
  orange: "#c2410c",
  violet: "#6d28d9",
  purple: "#9333ea",
  indigo: "#4f46e5",
  brown: "#92400e",
  gray: "#334155"
});

export const PLANNING_RICH_TEXT_CARET = "<\u{F0000}>";

const TEXT_MARKS = ["bold", "italic", "underline"];
const FONT_SIZE_UNIT_PIXELS = Object.freeze({ pt: 4 / 3, em: 16, rem: 16, "%": 0.16 });
const IGNORED_TAGS = new Set(["style", "script", "title", "meta", "link", "template", "noscript"]);
const BLOCK_TAGS = new Set([
  "address", "article", "aside", "blockquote", "caption", "center", "dd", "details", "div", "dl", "dt",
  "fieldset", "figcaption", "figure", "footer", "form", "h1", "h2", "h3", "h4", "h5", "h6", "header", "hr",
  "li", "main", "nav", "p", "pre", "section", "summary", "tbody", "td", "tfoot", "th", "thead", "tr"
]);

function textNode(value, marks = {}) {
  const text = normalizePlanningNoteText(value);
  if (!text) return null;
  const next = { text };
  TEXT_MARKS.forEach((mark) => { if (marks[mark]) next[mark] = true; });
  const size = Number(marks.size);
  if (PLANNING_RICH_TEXT_SIZES.includes(size)) next.size = size;
  const color = String(marks.color || "");
  if (marks.color === null) next.color = null;
  else if (Object.hasOwn(PLANNING_RICH_TEXT_COLORS, color)) next.color = color;
  if (isAllowedPlanningNoteLink(marks.link)) next.link = String(marks.link);
  return next;
}

function normaliseInlines(value) {
  const result = [];
  (Array.isArray(value) ? value : []).forEach((raw) => {
    const node = textNode(raw?.text, raw || {});
    if (!node) return;
    const previous = result.at(-1);
    if (previous && TEXT_MARKS.every((mark) => Boolean(previous[mark]) === Boolean(node[mark]))
      && previous.size === node.size && previous.color === node.color && previous.link === node.link) {
      previous.text += node.text;
    } else result.push(node);
  });
  return result;
}

function normaliseParagraph(children) {
  const inlines = normaliseInlines(children);
  const isBlank = /^[ \t]*\n?[ \t]*$/u.test(inlines.map(({ text }) => text).join(""));
  return { type: "paragraph", children: isBlank ? [] : inlines };
}

function normaliseBlocks(value) {
  const blocks = [];
  const stack = [{ type: "blocks", source: Array.isArray(value) ? value : [], target: blocks, index: 0 }];
  while (stack.length) {
    const frame = stack.at(-1);
    if (frame.type === "blocks") {
      if (frame.index >= frame.source.length) { stack.pop(); continue; }
      const raw = frame.source[frame.index++];
      if (!raw || typeof raw !== "object") continue;
      if (raw.type === "paragraph") {
        frame.target.push(normaliseParagraph(raw.children));
        continue;
      }
      if (raw.type === "list" && (raw.ordered === true || raw.ordered === false)) {
        const source = Array.isArray(raw.items) ? raw.items : [];
        const items = source.map(() => []);
        stack.push({ type: "commitList", target: frame.target, ordered: raw.ordered, items });
        stack.push({ type: "listItems", source, items, index: 0 });
        continue;
      }
      if (raw.type === "table") {
        const source = Array.isArray(raw.rows) ? raw.rows : [];
        const rows = source.map((row) => Array.isArray(row) ? row.map(() => []) : []);
        stack.push({ type: "commitTable", target: frame.target, rows });
        stack.push({ type: "tableCells", source, rows, rowIndex: 0, cellIndex: 0 });
      }
      continue;
    }
    if (frame.type === "listItems") {
      if (frame.index >= frame.source.length) { stack.pop(); continue; }
      const index = frame.index++;
      stack.push({ type: "blocks", source: Array.isArray(frame.source[index]) ? frame.source[index] : [], target: frame.items[index], index: 0 });
      continue;
    }
    if (frame.type === "tableCells") {
      while (frame.rowIndex < frame.source.length
        && frame.cellIndex >= (Array.isArray(frame.source[frame.rowIndex]) ? frame.source[frame.rowIndex].length : 0)) {
        frame.rowIndex += 1;
        frame.cellIndex = 0;
      }
      if (frame.rowIndex >= frame.source.length) { stack.pop(); continue; }
      const rowIndex = frame.rowIndex;
      const cellIndex = frame.cellIndex++;
      stack.push({
        type: "blocks",
        source: Array.isArray(frame.source[rowIndex][cellIndex]) ? frame.source[rowIndex][cellIndex] : [],
        target: frame.rows[rowIndex][cellIndex],
        index: 0
      });
      continue;
    }
    if (frame.type === "commitList") {
      stack.pop();
      if (frame.items.length) frame.target.push({ type: "list", ordered: frame.ordered, items: frame.items });
      continue;
    }
    stack.pop();
    const rows = frame.rows.filter((row) => row.length);
    const columns = rows.reduce((max, row) => Math.max(max, row.length), 0);
    if (!rows.length || !columns) continue;
    frame.target.push({ type: "table", rows: rows.map((row) => {
      const next = [...row];
      while (next.length < columns) next.push([]);
      return next;
    }) });
  }
  return blocks;
}

export function createPlanningRichTextFromPlainText(value) {
  const text = normalizePlanningNoteText(value);
  return {
    version: PLANNING_RICH_TEXT_VERSION,
    blocks: text.split("\n").map((line) => ({ type: "paragraph", children: line ? [{ text: line }] : [] }))
      .filter((block, index, blocks) => block.children.length || blocks.length > 1 || index === 0)
  };
}

export function normalizePlanningRichText(value, fallbackText = "") {
  const raw = value && typeof value === "object" && !Array.isArray(value) ? value : null;
  const blocks = normaliseBlocks(raw?.blocks);
  return blocks.length
    ? { version: PLANNING_RICH_TEXT_VERSION, blocks }
    : createPlanningRichTextFromPlainText(fallbackText);
}

function inlinePlainText(children) {
  return normaliseInlines(children).map((node) => node.text).join("");
}

export function planningRichTextToPlainText(value, fallbackText = "") {
  const documentValue = normalizePlanningRichText(value, fallbackText);
  const results = [];
  const stack = documentValue.blocks.slice().reverse().map((block) => ({ type: "block", block, listIndex: 0, target: results }));
  while (stack.length) {
    const frame = stack.pop();
    if (frame.type === "block") {
      if (frame.block.type === "paragraph") { frame.target.push(inlinePlainText(frame.block.children)); continue; }
      if (frame.block.type === "list") {
        const items = frame.block.items.map(() => []);
        stack.push({ type: "list", block: frame.block, items, target: frame.target });
        for (let itemIndex = frame.block.items.length - 1; itemIndex >= 0; itemIndex -= 1) {
          const item = frame.block.items[itemIndex];
          for (let childIndex = item.length - 1; childIndex >= 0; childIndex -= 1) {
            stack.push({ type: "block", block: item[childIndex], listIndex: itemIndex, target: items[itemIndex] });
          }
        }
        continue;
      }
      if (frame.block.type === "table") {
        const rows = frame.block.rows.map((row) => row.map(() => []));
        stack.push({ type: "table", rows, target: frame.target });
        for (let rowIndex = frame.block.rows.length - 1; rowIndex >= 0; rowIndex -= 1) {
          const row = frame.block.rows[rowIndex];
          for (let cellIndex = row.length - 1; cellIndex >= 0; cellIndex -= 1) {
            const cell = row[cellIndex];
            for (let childIndex = cell.length - 1; childIndex >= 0; childIndex -= 1) {
              stack.push({ type: "block", block: cell[childIndex], listIndex: frame.listIndex, target: rows[rowIndex][cellIndex] });
            }
          }
        }
      }
      continue;
    }
    if (frame.type === "list") {
      frame.target.push(frame.items.map((item, index) => item.filter(Boolean).map((text) =>
        `${frame.block.ordered ? `${index + 1}.` : "•"} ${text}`
      ).join("\n")).join("\n"));
      continue;
    }
    frame.target.push(frame.rows.map((row) => row.map((cell) => cell.join("\n")).join("\t")).join("\n"));
  }
  return results.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

function readStyleSize(element) {
  const fontSizeMap = { 1: 12, 2: 12, 3: 14, 4: 16, 5: 18, 6: 22, 7: 22 };
  const classSize = [...(element.classList || [])].find((value) => /^planning-rich-size-(?:12|14|16|18|22)$/u.test(value));
  if (classSize) return Number(classSize.slice("planning-rich-size-".length));
  const htmlSize = Number(element.getAttribute?.("size"));
  if (fontSizeMap[htmlSize]) return fontSizeMap[htmlSize];
  const [, amount, unit] = String(element.style?.fontSize || "").match(/^([\d.]+)(pt|r?em|%)?/u) || [];
  const parsed = Number.parseFloat(amount) * (FONT_SIZE_UNIT_PIXELS[unit] || 1);
  return PLANNING_RICH_TEXT_SIZES.reduce((closest, candidate) =>
    Math.abs(candidate - parsed) < Math.abs(closest - parsed) ? candidate : closest, 14);
}

function readColorName(element) {
  if (element.classList?.contains("planning-rich-color-default")) return null;
  return [...(element.classList || [])]
    .map((value) => value.match(/^planning-rich-color-([a-z]+)$/u)?.[1] || "")
    .find(Boolean) || "";
}

function readInlineMarks(node, tag, marks) {
  const next = { ...marks };
  const { fontWeight, fontStyle, fontSize, textDecorationLine } = node.style || {};
  if (["b", "strong"].includes(tag)) next.bold = true;
  if (["i", "em"].includes(tag)) next.italic = true;
  if (tag === "u" || (tag !== "a" && !marks.link && textDecorationLine?.includes("underline"))) next.underline = true;
  if (fontWeight) next.bold = /^(?:bold|bolder|[6-9]00)$/u.test(fontWeight);
  if (fontStyle) next.italic = /^(?:italic|oblique)/u.test(fontStyle);
  if (["span", "font"].includes(tag) && (fontSize || node.hasAttribute("size") || node.className?.includes("planning-rich-size-"))) next.size = readStyleSize(node);
  if (tag === "span" && node.className?.includes("planning-rich-color-")) next.color = readColorName(node);
  if (tag === "a" && isAllowedPlanningNoteLink(node.getAttribute("href"))) next.link = node.getAttribute("href");
  return next;
}

function readWhitespaceMode(node, tag, inherited) {
  if (inherited === "editor") return inherited;
  const whiteSpace = node.style?.whiteSpace || node.style?.whiteSpaceCollapse;
  if (!whiteSpace) return tag === "pre" ? "preserve" : inherited;
  return /^(?:pre|break-spaces)/u.test(whiteSpace) ? "preserve" : "collapse";
}

function readListItems(list) {
  const items = [];
  [...list.children].forEach((child) => {
    const tag = child.tagName.toLowerCase();
    if (tag === "li") items.push([...child.childNodes]);
    else if (["ul", "ol"].includes(tag) && items.length) items.at(-1).push(child);
    else if (!IGNORED_TAGS.has(tag)) items.push([child]);
  });
  return items;
}

function readTableCells(table) {
  const sections = ["thead", "tbody", "tfoot"].map((section) => `:scope > ${section} > tr`);
  return [...table.querySelectorAll([...sections, ":scope > tr"].join(", "))].map((row) => (
    [...row.children]
      .filter((cell) => ["td", "th"].includes(cell.tagName.toLowerCase()))
      .map((cell) => [...cell.childNodes])
  ));
}

function appendTextToFlow(flow, value, marks, whitespace) {
  let text = normalizePlanningNoteText(value);
  if (whitespace === "editor") text = text.replace(/\n/gu, " ");
  if (whitespace === "collapse") {
    text = text.replace(/[ \t\n\f]+/gu, " ");
    if (/^$|[ \n]$/u.test(flow.children.at(-1)?.text ?? "")) text = text.replace(/^ /u, "");
  }
  const node = textNode(text, marks);
  if (node) flow.children.push(node);
}

function closeFlowParagraph(flow, whitespace) {
  const children = flow.children;
  flow.children = [];
  const last = children.at(-1);
  if (!last || children.every(({ text }) => /^[ \t]*$/u.test(text))) return;
  last.text = last.text.replace(whitespace === "collapse" ? / ?\n?$/u : /\n$/u, "");
  flow.target.push({ type: "paragraph", children });
}

function collectBlocks(nodes, whitespace) {
  const blocks = [];
  const createFrame = (source, target, frameMarks, frameWhitespace) => ({
    nodes: [...source], index: 0, marks: frameMarks, whitespace: frameWhitespace,
    flow: { target, children: [] }, isBlock: true
  });
  const stack = [createFrame(nodes, blocks, {}, whitespace)];
  while (stack.length) {
    const frame = stack.at(-1);
    if (frame.commit) {
      stack.pop();
      frame.commit();
      continue;
    }
    const { flow } = frame;
    if (frame.index >= frame.nodes.length) {
      stack.pop();
      if (frame.isBlock) closeFlowParagraph(flow, frame.whitespace);
      continue;
    }
    const node = frame.nodes[frame.index++];
    if (node.nodeType === Node.TEXT_NODE) {
      appendTextToFlow(flow, node.textContent, frame.marks, frame.whitespace);
      continue;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) continue;
    const tag = node.tagName.toLowerCase();
    if (IGNORED_TAGS.has(tag)) continue;
    if (tag === "br") {
      if (!node.className?.includes("Apple-interchange-newline")) flow.children.push(textNode("\n", frame.marks));
      continue;
    }
    const marks = readInlineMarks(node, tag, frame.marks);
    const nodeWhitespace = readWhitespaceMode(node, tag, frame.whitespace);
    if (["ul", "ol", "table"].includes(tag)) {
      closeFlowParagraph(flow, frame.whitespace);
      const isTable = tag === "table";
      const sources = isTable ? readTableCells(node) : [readListItems(node)];
      const rows = sources.map((row) => row.map(() => []));
      stack.push({
        commit: () => {
          if (isTable && rows.length) flow.target.push({ type: "table", rows });
          if (!isTable && rows[0].length) flow.target.push({ type: "list", ordered: tag === "ol", items: rows[0] });
        }
      });
      const entries = sources.flatMap((row, rowIndex) => row.map((source, index) => (
        createFrame(source, rows[rowIndex][index], marks, nodeWhitespace)
      )));
      entries.reverse().forEach((entry) => stack.push(entry));
      continue;
    }
    const isBlock = BLOCK_TAGS.has(tag);
    if (isBlock) closeFlowParagraph(flow, frame.whitespace);
    stack.push({ nodes: [...node.childNodes], index: 0, marks, whitespace: nodeWhitespace, flow, isBlock });
  }
  return blocks;
}

export function planningRichTextFromElement(element, fallbackText = "") {
  if (!element) return createPlanningRichTextFromPlainText(fallbackText);
  return normalizePlanningRichText({
    version: PLANNING_RICH_TEXT_VERSION,
    blocks: collectBlocks(element.childNodes, "editor")
  }, fallbackText);
}

function createLineNodes(text, documentRef) {
  return text.split("\n").flatMap((line, index) => [
    ...(index ? [documentRef.createElement("br")] : []),
    ...(line ? [documentRef.createTextNode(line)] : [])
  ]);
}

function appendInline(parent, inline, documentRef) {
  let nodes = createLineNodes(inline.text, documentRef);
  const wrap = (tagName, className = "") => {
    const element = documentRef.createElement(tagName);
    if (className) element.className = className;
    element.append(...nodes);
    nodes = [element];
    return element;
  };
  if (inline.link) {
    const link = wrap("a", "planning-note-link");
    link.href = inline.link;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.referrerPolicy = "no-referrer";
    link.contentEditable = "false";
  }
  if (inline.underline) wrap("u");
  if (inline.italic) wrap("em");
  if (inline.bold) wrap("strong");
  if (inline.size) wrap("span", `planning-rich-size-${inline.size}`);
  if (Object.hasOwn(inline, "color")) wrap("span", `planning-rich-color-${inline.color || "default"}`);
  parent.append(...nodes);
}

function appendBlocks(parent, blocks, documentRef) {
  const stack = blocks.slice().reverse().map((block) => ({ parent, block }));
  while (stack.length) {
    const { parent: target, block } = stack.pop();
    if (block.type === "paragraph") {
      const paragraph = documentRef.createElement("p");
      block.children.forEach((inline) => appendInline(paragraph, inline, documentRef));
      if (/^$|\n$/u.test(block.children.at(-1)?.text ?? "")) paragraph.append(documentRef.createElement("br"));
      target.append(paragraph);
      continue;
    }
    if (block.type === "list") {
      const list = documentRef.createElement(block.ordered ? "ol" : "ul");
      const items = block.items.map((item) => {
        const listItem = documentRef.createElement("li");
        if (!item.length) listItem.append(documentRef.createElement("br"));
        list.append(listItem);
        return listItem;
      });
      target.append(list);
      for (let itemIndex = block.items.length - 1; itemIndex >= 0; itemIndex -= 1) {
        const item = block.items[itemIndex];
        for (let childIndex = item.length - 1; childIndex >= 0; childIndex -= 1) {
          stack.push({ parent: items[itemIndex], block: item[childIndex] });
        }
      }
      continue;
    }
    if (block.type === "table") {
      const table = documentRef.createElement("table");
      const body = documentRef.createElement("tbody");
      const cells = block.rows.map((row) => {
        const tr = documentRef.createElement("tr");
        const rowCells = row.map((cell) => {
          const td = documentRef.createElement("td");
          if (!cell.length) td.append(documentRef.createElement("br"));
          tr.append(td);
          return td;
        });
        body.append(tr);
        return rowCells;
      });
      table.append(body); target.append(table);
      for (let rowIndex = block.rows.length - 1; rowIndex >= 0; rowIndex -= 1) {
        const row = block.rows[rowIndex];
        for (let cellIndex = row.length - 1; cellIndex >= 0; cellIndex -= 1) {
          const cell = row[cellIndex];
          for (let childIndex = cell.length - 1; childIndex >= 0; childIndex -= 1) {
            stack.push({ parent: cells[rowIndex][cellIndex], block: cell[childIndex] });
          }
        }
      }
    }
  }
}

export function renderPlanningRichText(element, value, fallbackText = "") {
  if (!element) return;
  const documentValue = normalizePlanningRichText(value, fallbackText);
  element.replaceChildren();
  appendBlocks(element, documentValue.blocks, element.ownerDocument || document);
}

export function planningRichTextToArchiveBlocks(value, fallbackText = "") {
  return normalizePlanningRichText(value, fallbackText).blocks;
}

export function planningRichTextFromClipboard(html, text) {
  if (!html || typeof document === "undefined") return createPlanningRichTextFromPlainText(text);
  const template = document.createElement("template");
  template.innerHTML = html;
  return normalizePlanningRichText({
    version: PLANNING_RICH_TEXT_VERSION,
    blocks: collectBlocks(template.content.childNodes, "collapse")
  }, text);
}

function findCaretParagraph(blocks) {
  const stack = [blocks];
  while (stack.length) {
    const container = stack.pop();
    for (let index = 0; index < container.length; index += 1) {
      const block = container[index];
      if (block.type === "list") block.items.forEach((item) => stack.push(item));
      else if (block.type === "table") block.rows.forEach((row) => row.forEach((cell) => stack.push(cell)));
      else if (block.children.some(({ text }) => text.includes(PLANNING_RICH_TEXT_CARET))) return { container, index };
    }
  }
  return null;
}

function lastListParagraph(block) {
  let current = block;
  while (current?.type === "list") current = current.items.at(-1)?.at(-1);
  return current?.type === "paragraph" ? current : null;
}

export function insertPlanningRichTextAtCaret(value, inserted) {
  const documentValue = normalizePlanningRichText(value);
  const position = findCaretParagraph(documentValue.blocks);
  if (!position) return documentValue;
  const { container, index } = position;
  const { children } = container[index];
  const caretIndex = children.findIndex(({ text }) => text.includes(PLANNING_RICH_TEXT_CARET));
  const { text: caretText, link: _link, ...caretMarks } = children[caretIndex];
  const [textBefore, textAfter] = caretText.split(PLANNING_RICH_TEXT_CARET);
  const before = [...children.slice(0, caretIndex), { ...caretMarks, text: textBefore }];
  const after = [{ ...caretMarks, text: textAfter }, ...children.slice(caretIndex + 1)];
  const caret = { ...caretMarks, text: PLANNING_RICH_TEXT_CARET };
  const paragraph = (inlines) => ({ type: "paragraph", children: inlines });
  const hasText = (inlines) => inlines.some(({ text }) => text);

  const blocks = inserted.blocks.map((block) => (block.type === "paragraph"
    ? paragraph(block.children.map((inline) => ({ ...caretMarks, ...inline })))
    : block));
  const startsWithText = blocks[0].type === "paragraph";
  if (startsWithText) blocks[0] = paragraph([...before, ...blocks[0].children]);
  else if (hasText(before)) blocks.unshift(paragraph(before));
  const last = blocks.at(-1);
  const listEnd = hasText(after) ? null : lastListParagraph(last);
  if (last.type === "paragraph") blocks[blocks.length - 1] = paragraph([...last.children, caret, ...after]);
  else if (listEnd) listEnd.children.push(caret);
  else blocks.push(paragraph([caret, ...after]));
  container.splice(index, 1, ...blocks);
  return normalizePlanningRichText(documentValue);
}

export function linkifyPlanningRichText(value, fallbackText = "") {
  const documentValue = normalizePlanningRichText(value, fallbackText);
  const linkify = (children) => children.flatMap((inline) => {
    if (inline.link) return [inline];
    return tokenizePlanningNoteLinks(inline.text).map((token) => token.type === "link"
      ? { ...inline, text: token.value, link: token.href }
      : { ...inline, text: token.value });
  });
  const blocks = [];
  const stack = documentValue.blocks.slice().reverse().map((block) => ({ block, target: blocks }));
  while (stack.length) {
    const { block, target } = stack.pop();
    if (block.type === "paragraph") {
      target.push({ ...block, children: linkify(block.children) });
      continue;
    }
    if (block.type === "list") {
      const mapped = { ...block, items: block.items.map(() => []) };
      target.push(mapped);
      for (let itemIndex = block.items.length - 1; itemIndex >= 0; itemIndex -= 1) {
        const item = block.items[itemIndex];
        for (let childIndex = item.length - 1; childIndex >= 0; childIndex -= 1) {
          stack.push({ block: item[childIndex], target: mapped.items[itemIndex] });
        }
      }
      continue;
    }
    if (block.type === "table") {
      const mapped = { ...block, rows: block.rows.map((row) => row.map(() => [])) };
      target.push(mapped);
      for (let rowIndex = block.rows.length - 1; rowIndex >= 0; rowIndex -= 1) {
        const row = block.rows[rowIndex];
        for (let cellIndex = row.length - 1; cellIndex >= 0; cellIndex -= 1) {
          const cell = row[cellIndex];
          for (let childIndex = cell.length - 1; childIndex >= 0; childIndex -= 1) {
            stack.push({ block: cell[childIndex], target: mapped.rows[rowIndex][cellIndex] });
          }
        }
      }
      continue;
    }
    target.push(block);
  }
  return { ...documentValue, blocks };
}
