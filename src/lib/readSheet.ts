/** Lee un Excel (.xlsx), CSV o la tabla HTML que ITMS Plus guarda como .xls. Corre en el navegador. */
export async function readSheet(file: File): Promise<string[][]> {
  const buffer = await file.arrayBuffer();
  const head = new Uint8Array(buffer.slice(0, 4));
  let rows: string[][];
  if (head[0] === 0x50 && head[1] === 0x4b) {
    const { default: ExcelJS } = await import('exceljs');
    const book = new ExcelJS.Workbook();
    await book.xlsx.load(buffer);
    rows = [];
    book.worksheets[0]?.eachRow((r) => {
      rows.push(Array.from({ length: r.cellCount }, (_, i) => { const c = r.getCell(i + 1); return c.value instanceof Date ? c.value.toISOString().slice(0, 10) : c.text ?? ''; }));
    });
  } else if (head[0] === 0xd0 && head[1] === 0xcf) {
    throw new Error('Es un Excel viejo (.xls). Ábrelo en Excel y guárdalo como .xlsx');
  } else {
    let text = new TextDecoder('utf-8').decode(buffer);
    if (text.includes('\ufffd')) text = new TextDecoder('windows-1252').decode(buffer);
    if (/<t(able|r|d)\b/i.test(text)) {
      const doc = new DOMParser().parseFromString(text, 'text/html');
      rows = Array.from(doc.querySelectorAll('tr')).map((tr) => Array.from(tr.querySelectorAll('th,td')).map((td) => td.textContent ?? ''));
    } else rows = parseCsv(text);
  }
  return rows.map((r) => r.map((c) => c.replace(/\u00a0/g, ' ').trim())).filter((r) => r.some(Boolean));
}

function parseCsv(text: string) {
  const first = text.split('\n', 1)[0];
  const sep = [';', '\t', ','].sort((a, b) => first.split(b).length - first.split(a).length)[0];
  const rows: string[][] = [[]];
  let cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; } else cell += ch; }
    else if (ch === '"') quoted = true;
    else if (ch === sep || ch === '\n') { rows[rows.length - 1].push(cell); cell = ''; if (ch === '\n') rows.push([]); }
    else if (ch !== '\r') cell += ch;
  }
  rows[rows.length - 1].push(cell);
  return rows;
}
