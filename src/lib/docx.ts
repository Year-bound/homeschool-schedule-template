// A small Word (.docx) writer with no dependency, built in the browser, nothing sent to a server.
// A .docx is a zip of a few XML files; this writes an uncompressed (stored) zip, which Word, Pages,
// LibreOffice and Google Docs all open. It covers paragraphs with runs, tables with optional borders
// and the page size.

export type Run = { text: string; bold?: boolean; size?: number; color?: string; font?: "serif" | "sans" };
export type Para = {
  kind: "p";
  runs: Run[];
  align?: "left" | "center" | "right";
  /** Space after, in points. */
  after?: number;
  before?: number;
  /** A line under the paragraph (a rule, or a line to sign on). */
  rule?: boolean;
  keepNext?: boolean;
};
/** A cell holds paragraphs, or a nested table . */
export type Cell = { paras: (Para | Table)[]; width: number; align?: "left" | "center" | "right"; shade?: string };
export type Table = { kind: "table"; rows: { cells: Cell[]; header?: boolean }[]; borders?: "rows" | "none" | "grid" };
export type Block = Para | Table;
export type DocSpec = { title: string; author?: string; subject?: string; landscape?: boolean; blocks: Block[] };

export const SERIF = "Georgia";
export const SANS = "Arial";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export const p = (text: string | Run[], o: Omit<Para, "kind" | "runs"> & Partial<Run> = {}): Para => {
  const { bold, size, color, font, ...para } = o;
  const runs = typeof text === "string" ? [{ text, bold, size, color, font }] : text;
  return { kind: "p", runs, ...para };
};

function runXml(r: Run): string {
  const font = r.font === "serif" ? SERIF : SANS;
  const props = [
    `<w:rFonts w:ascii="${font}" w:hAnsi="${font}" w:cs="${font}"/>`,
    r.bold ? "<w:b/>" : "",
    r.color ? `<w:color w:val="${r.color.replace("#", "")}"/>` : "",
    `<w:sz w:val="${Math.round((r.size ?? 10) * 2)}"/>`,
  ].join("");
  // Keep spaces; a tab or line break would be a separate element, which the documents don't need.
  return `<w:r><w:rPr>${props}</w:rPr><w:t xml:space="preserve">${esc(r.text)}</w:t></w:r>`;
}

function paraXml(b: Para): string {
  const pPr = [
    b.keepNext ? "<w:keepNext/>" : "",
    b.rule ? '<w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="17221E"/></w:pBdr>' : "",
    `<w:spacing w:before="${Math.round((b.before ?? 0) * 20)}" w:after="${Math.round((b.after ?? 4) * 20)}"/>`,
    b.align && b.align !== "left" ? `<w:jc w:val="${b.align === "center" ? "center" : "right"}"/>` : "",
  ].join("");
  // An empty ruled paragraph (a line to sign on) gets a no-break space, so every reader draws it.
  const runs = b.runs.filter((r) => r.text);
  const body = runs.length ? runs.map(runXml).join("") : b.rule ? runXml({ text: "\u00a0", size: b.runs[0]?.size }) : "";
  return `<w:p><w:pPr>${pPr}</w:pPr>${body}</w:p>`;
}

function tableXml(t: Table, totalTwips: number): string {
  const line = (side: string, on: boolean) => (on ? `<w:${side} w:val="single" w:sz="4" w:space="0" w:color="C9CCCB"/>` : `<w:${side} w:val="nil"/>`);
  const grid = t.borders === "grid";
  const rowsB = t.borders !== "none";
  const borders = `<w:tblBorders>${line("top", rowsB)}${line("left", grid)}${line("bottom", rowsB)}${line("right", grid)}${line("insideH", rowsB)}${line("insideV", grid)}</w:tblBorders>`;
  const widths = t.rows[0]?.cells.map((c) => Math.round(c.width * totalTwips)) ?? [];
  const rows = t.rows
    .map((row) => {
      const trPr = row.header ? "<w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>" : "<w:trPr><w:cantSplit/></w:trPr>";
      const cells = row.cells
        .map((c, i) => {
          const tcPr = `<w:tcPr><w:tcW w:w="${widths[i] ?? Math.round(c.width * totalTwips)}" w:type="dxa"/>${c.shade ? `<w:shd w:val="clear" w:color="auto" w:fill="${c.shade.replace("#", "")}"/>` : ""}</w:tcPr>`;
          const w = widths[i] ?? Math.round(c.width * totalTwips);
          const content = c.paras.length ? c.paras : [p("")];
          const xml = content.map((q) => (q.kind === "table" ? tableXml(q, w - 160) : paraXml({ ...q, align: q.align ?? c.align, after: q.after ?? 0 })));
          // A cell must end with a paragraph.
          if (content[content.length - 1].kind === "table") xml.push(paraXml(p("", { after: 0 })));
          return `<w:tc>${tcPr}${xml.join("")}</w:tc>`;
        })
        .join("");
      return `<w:tr>${trPr}${cells}</w:tr>`;
    })
    .join("");
  return `<w:tbl><w:tblPr><w:tblW w:w="${totalTwips}" w:type="dxa"/>${borders}<w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="60" w:type="dxa"/><w:left w:w="80" w:type="dxa"/><w:bottom w:w="60" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${widths.map((w) => `<w:gridCol w:w="${w}"/>`).join("")}</w:tblGrid>${rows}</w:tbl>`;
}

export function documentXml(spec: DocSpec): string {
  // US Letter, 0.6" margins (portrait) or 0.75" (landscape).
  const [w, h] = spec.landscape ? [15840, 12240] : [12240, 15840];
  const margin = spec.landscape ? 1080 : 864;
  const content = w - margin * 2;
  const body = spec.blocks.map((b) => (b.kind === "p" ? paraXml(b) : tableXml(b, content) + paraXml(p("", { after: 0 })))).join("");
  const sect = `<w:sectPr><w:pgSz w:w="${w}" w:h="${h}"${spec.landscape ? ' w:orient="landscape"' : ""}/><w:pgMar w:top="${margin}" w:right="${margin}" w:bottom="${margin}" w:left="${margin}" w:header="432" w:footer="432" w:gutter="0"/></w:sectPr>`;
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}${sect}</w:body></w:document>`;
}

const CONTENT_TYPES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`;
const RELS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`;
const DOC_RELS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`;
// Word files name Georgia / Arial outright: every Mac and Windows has them, so the file looks the same when edited.
const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="${SANS}" w:hAnsi="${SANS}" w:cs="${SANS}"/><w:color w:val="17221E"/><w:sz w:val="20"/><w:lang w:val="en-US"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="80" w:line="264" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style></w:styles>`;

const core = (spec: DocSpec) =>
  `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${esc(spec.title)}</dc:title><dc:subject>${esc(spec.subject ?? "")}</dc:subject><dc:creator>${esc(spec.author ?? "")}</dc:creator><cp:keywords>homeschool schedule</cp:keywords></cp:coreProperties>`;

// ── Stored zip ────────────────────────────────────────────────────────────────
const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(b: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

export function zip(files: { name: string; data: string }[]): Uint8Array {
  const enc = new TextEncoder();
  const parts: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const f of files) {
    const name = enc.encode(f.name);
    const data = enc.encode(f.data);
    const crc = crc32(data);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(6, 0x0800, true); // UTF-8 names
    local.setUint16(8, 0, true); // stored
    local.setUint16(10, 0, true);
    local.setUint16(12, 0x21, true); // 1980-01-01
    local.setUint32(14, crc, true);
    local.setUint32(18, data.length, true);
    local.setUint32(22, data.length, true);
    local.setUint16(26, name.length, true);
    local.setUint16(28, 0, true);
    parts.push(new Uint8Array(local.buffer), name, data);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true);
    c.setUint16(4, 20, true);
    c.setUint16(6, 20, true);
    c.setUint16(8, 0x0800, true);
    c.setUint16(10, 0, true);
    c.setUint16(12, 0, true);
    c.setUint16(14, 0x21, true);
    c.setUint32(16, crc, true);
    c.setUint32(20, data.length, true);
    c.setUint32(24, data.length, true);
    c.setUint16(28, name.length, true);
    c.setUint32(42, offset, true);
    central.push(new Uint8Array(c.buffer), name);
    offset += 30 + name.length + data.length;
  }
  const size = central.reduce((s, b) => s + b.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, size, true);
  end.setUint32(16, offset, true);
  const all = [...parts, ...central, new Uint8Array(end.buffer)];
  const out = new Uint8Array(all.reduce((s, b) => s + b.length, 0));
  let at = 0;
  for (const b of all) {
    out.set(b, at);
    at += b.length;
  }
  return out;
}

export function buildDocx(spec: DocSpec): Uint8Array {
  return zip([
    { name: "[Content_Types].xml", data: CONTENT_TYPES },
    { name: "_rels/.rels", data: RELS },
    { name: "word/document.xml", data: documentXml(spec) },
    { name: "word/_rels/document.xml.rels", data: DOC_RELS },
    { name: "word/styles.xml", data: STYLES },
    { name: "docProps/core.xml", data: core(spec) },
  ]);
}

export const DOCX_TYPE = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
/** "Sam-Homeschool-Schedule.pdf" → "Sam-Homeschool-Schedule.docx" */
export const docxName = (pdfName: string) => pdfName.replace(/\.pdf$/i, "") + ".docx";
