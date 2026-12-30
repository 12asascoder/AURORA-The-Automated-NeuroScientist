// Writes an Excel workbook with native, editable charts. No dependencies: an .xlsx is a zip of small XML files.
import type { Analysis, Experiment, ModelSpec } from './types';
import { STATE_NAMES } from './types';
import { statement, TEMPLATES, VERDICTS } from './report';

type Cell = string | number | null | undefined;
interface Sheet {
  name: string;
  rows: Cell[][];
  widths: number[];
  bold: number[]; // row numbers, from 0, drawn as headings
  charts?: { xml: string; from: [number, number]; to: [number, number] }[]; // column, row
}

export const STATE_HEX = ['4AA3E8', '8450D6', 'E8590C', '0E8F7A'];
const esc = (s: string) => s.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const col = (i: number): string => (i > 25 ? col(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + (i % 26));
const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const OFFICE = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const PACKAGE = 'http://schemas.openxmlformats.org/package/2006';
const MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';

/* Charts */
const fill = (hex: string) => `<c:spPr><a:solidFill><a:srgbClr val="${hex}"/></a:solidFill><a:ln w="19050"><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill></a:ln></c:spPr>`;
const ref = (tag: 'cat' | 'val', range: string, values: Cell[]) => {
  const kind = tag === 'cat' && typeof values[0] === 'string' ? 'str' : 'num';
  const points = values.map((v, i) => `<c:pt idx="${i}"><c:v>${esc(String(v ?? 0))}</c:v></c:pt>`).join('');
  return `<c:${tag}><c:${kind}Ref><c:f>${range}</c:f><c:${kind}Cache>${kind === 'num' ? '<c:formatCode>General</c:formatCode>' : ''}<c:ptCount val="${values.length}"/>${points}</c:${kind}Cache></c:${kind}Ref></c:${tag}>`;
};
const label = (text: string, size: number) =>
  `<c:title><c:tx><c:rich><a:bodyPr/><a:p><a:pPr><a:defRPr sz="${size}" b="${Number(size > 1100)}"/></a:pPr><a:r><a:rPr lang="en" sz="${size}" b="${Number(size > 1100)}"/><a:t>${esc(text)}</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title>`;
const chart = (title: string, plot: string, legend: boolean) =>
  `${XML}<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="${OFFICE}"><c:roundedCorners val="0"/><c:chart>${label(title, 1400)}<c:autoTitleDeleted val="0"/><c:plotArea><c:layout/>${plot}</c:plotArea>${legend ? '<c:legend><c:legendPos val="b"/><c:overlay val="0"/></c:legend>' : ''}<c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/></c:chart></c:chartSpace>`;
const axes = (x: string, y: string, format: string, extra = '', skip = '') => {
  const grid = '<c:majorGridlines><c:spPr><a:ln w="6350"><a:solidFill><a:srgbClr val="E3DEE6"/></a:solidFill></a:ln></c:spPr></c:majorGridlines>';
  return `<c:catAx><c:axId val="1"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="b"/>${label(x, 1000)}<c:numFmt formatCode="0" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="low"/><c:crossAx val="2"/><c:crosses val="autoZero"/>${skip}</c:catAx>` +
    `<c:valAx><c:axId val="2"/><c:scaling><c:orientation val="minMax"/>${extra}</c:scaling><c:delete val="0"/><c:axPos val="l"/>${grid}${label(y, 1000)}<c:numFmt formatCode="${format}" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/><c:crossAx val="1"/><c:crosses val="autoZero"/></c:valAx>`;
};
const series = (i: number, name: string, body: string) => `<c:ser><c:idx val="${i}"/><c:order val="${i}"/><c:tx><c:v>${esc(name)}</c:v></c:tx>${body}</c:ser>`;
const shown = (value: boolean, percent: boolean, format = '') =>
  `<c:dLbls>${format ? `<c:numFmt formatCode="${format}" sourceLinked="0"/>` : ''}<c:showLegendKey val="0"/><c:showVal val="${Number(value)}"/><c:showCatName val="0"/><c:showSerName val="0"/><c:showPercent val="${Number(percent)}"/><c:showBubbleSize val="0"/></c:dLbls>`;

/* Zip, without compression */
const TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function zip(files: [string, string][]): Uint8Array {
  const text = new TextEncoder();
  const [body, index]: [Uint8Array[], Uint8Array[]] = [[], []];
  let at = 0;
  const header = (sizes: [number, number][]) => {
    const out = new DataView(new ArrayBuffer(sizes.reduce((s, [n]) => s + n, 0)));
    let p = 0;
    for (const [n, v] of sizes) {
      if (n === 4) out.setUint32(p, v, true);
      else out.setUint16(p, v, true);
      p += n;
    }
    return new Uint8Array(out.buffer);
  };
  for (const [path, content] of files) {
    const [name, data] = [text.encode(path), text.encode(content)];
    let crc = 0xffffffff;
    for (const b of data) crc = TABLE[(crc ^ b) & 255] ^ (crc >>> 8);
    crc = (crc ^ 0xffffffff) >>> 0;
    // Version, flags (UTF-8 names), method, time, date (1 Jan 2026), checksum, sizes, name length, extra length.
    const shared: [number, number][] = [[2, 20], [2, 0x800], [2, 0], [2, 0], [2, 0x5c21], [4, crc], [4, data.length], [4, data.length], [2, name.length], [2, 0]];
    body.push(header([[4, 0x04034b50], ...shared]), name, data);
    index.push(header([[4, 0x02014b50], [2, 20], ...shared, [2, 0], [2, 0], [2, 0], [4, 0], [4, at]]), name);
    at += 30 + name.length + data.length;
  }
  const size = index.reduce((s, b) => s + b.length, 0);
  const parts = [...body, ...index, header([[4, 0x06054b50], [2, 0], [2, 0], [2, files.length], [2, files.length], [4, size], [4, at], [2, 0]])];
  const out = new Uint8Array(parts.reduce((s, b) => s + b.length, 0));
  parts.reduce((p, b) => (out.set(b, p), p + b.length), 0);
  return out;
}

function build(sheets: Sheet[]): Uint8Array {
  const files: [string, string][] = [];
  const types: string[] = [];
  const rels = (list: [string, string][]) =>
    `${XML}<Relationships xmlns="${PACKAGE}/relationships">${list.map(([type, target], i) => `<Relationship Id="rId${i + 1}" Type="${OFFICE}/${type}" Target="${target}"/>`).join('')}</Relationships>`;
  let charts = 0;
  sheets.forEach((s, n) => {
    const rows = s.rows.map((row, r) => `<row r="${r + 1}">${row.map((v, c) => {
      const at = `r="${col(c)}${r + 1}" s="${s.bold.includes(r) ? 1 : 0}"`;
      if (v === null || v === undefined || v === '') return '';
      return typeof v === 'number' ? `<c ${at}><v>${v}</v></c>` : `<c ${at} t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
    }).join('')}</row>`).join('');
    files.push([`xl/worksheets/sheet${n + 1}.xml`, `${XML}<worksheet xmlns="${MAIN}" xmlns:r="${OFFICE}"><cols>${s.widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${rows}</sheetData>${s.charts ? '<drawing r:id="rId1"/>' : ''}</worksheet>`]);
    types.push(`<Override PartName="/xl/worksheets/sheet${n + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`);
    if (!s.charts) return;
    const point = (tag: string, [c, r]: [number, number]) => `<xdr:${tag}><xdr:col>${c}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${r}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:${tag}>`;
    const anchors = s.charts.map((c, i) => `<xdr:twoCellAnchor>${point('from', c.from)}${point('to', c.to)}<xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="${i + 2}" name="Chart ${i + 1}"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart"><c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" r:id="rId${i + 1}"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:twoCellAnchor>`).join('');
    files.push([`xl/worksheets/_rels/sheet${n + 1}.xml.rels`, rels([['drawing', `../drawings/drawing${n + 1}.xml`]])]);
    files.push([`xl/drawings/drawing${n + 1}.xml`, `${XML}<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="${OFFICE}">${anchors}</xdr:wsDr>`]);
    files.push([`xl/drawings/_rels/drawing${n + 1}.xml.rels`, rels(s.charts.map((_, i) => ['chart', `../charts/chart${charts + i + 1}.xml`]))]);
    types.push(`<Override PartName="/xl/drawings/drawing${n + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>`);
    for (const c of s.charts) {
      charts++;
      files.push([`xl/charts/chart${charts}.xml`, c.xml]);
      types.push(`<Override PartName="/xl/charts/chart${charts}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>`);
    }
  });
  const book = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
  return zip([
    ['[Content_Types].xml', `${XML}<Types xmlns="${PACKAGE}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${book}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${book}.styles+xml"/>${types.join('')}</Types>`],
    ['_rels/.rels', rels([['officeDocument', 'xl/workbook.xml']])],
    ['xl/workbook.xml', `${XML}<workbook xmlns="${MAIN}" xmlns:r="${OFFICE}"><sheets>${sheets.map((s, i) => `<sheet name="${esc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', rels([...sheets.map((_, i): [string, string] => ['worksheet', `worksheets/sheet${i + 1}.xml`]), ['styles', 'styles.xml']])],
    ['xl/styles.xml', `${XML}<styleSheet xmlns="${MAIN}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
    ...files,
  ]);
}

export const stateSeconds = (a: Analysis) => STATE_NAMES.map((_, s) => (a.state.filter((v) => v === s).length / a.state.length) * a.seconds);

export function workbook(e: Experiment, spec: ModelSpec): Uint8Array {
  const a = e.analysis;
  const seconds = stateSeconds(a).map((v) => Math.round(v * 10) / 10);
  const tests = a.findings.filter((f) => f.d !== undefined);
  const n = a.t.length;

  const summary: Cell[][] = [
    ['AURORA analysis', e.name],
    ['Source', e.source],
    ['Analysed', new Date(e.created).toISOString().slice(0, 16).replace('T', ' ')],
    ['Length (seconds)', Math.round(a.seconds)],
    ['Electrodes in the file', a.present.filter(Boolean).length],
    ['Rejected electrodes', a.bad.join(', ') || 'None'],
    ['Match with labels', a.agreement === null ? 'No labels in the file' : a.agreement],
    ['Use', 'Research only. Not a medical device.'],
    [],
    ['State', 'Seconds'],
    ...STATE_NAMES.map((s, i): Cell[] => [s, seconds[i]]),
    [],
    ['Test', 'Effect size (Cohen’s d)'],
    ...tests.map((f): Cell[] => [TEMPLATES[f.key].title, f.d]),
  ];
  const pie = `<c:pieChart><c:varyColors val="1"/>${series(0, 'Seconds', `${STATE_HEX.map((h, i) => `<c:dPt><c:idx val="${i}"/><c:bubble3D val="0"/>${fill(h)}</c:dPt>`).join('')}${shown(false, true, '0%')}${ref('cat', 'Summary!$A$11:$A$14', STATE_NAMES)}${ref('val', 'Summary!$B$11:$B$14', seconds)}`)}<c:firstSliceAng val="0"/></c:pieChart>`;
  const lines = `<c:lineChart><c:grouping val="standard"/><c:varyColors val="0"/>${STATE_NAMES.map((s, i) => series(i, s, `<c:spPr><a:ln w="22225"><a:solidFill><a:srgbClr val="${STATE_HEX[i]}"/></a:solidFill></a:ln></c:spPr><c:marker><c:symbol val="none"/></c:marker>${ref('cat', `Timeline!$A$2:$A$${n + 1}`, a.t)}${ref('val', `Timeline!$${col(i + 4)}$2:$${col(i + 4)}$${n + 1}`, a.p.map((p) => p[i]))}<c:smooth val="0"/>`)).join('')}<c:marker val="1"/><c:axId val="1"/><c:axId val="2"/></c:lineChart>${axes('Seconds', 'Probability', '0%', '<c:max val="1"/><c:min val="0"/>', `<c:tickLblSkip val="${Math.ceil(n / 12)}"/>`)}`;
  const bars = `<c:barChart><c:barDir val="col"/><c:grouping val="clustered"/><c:varyColors val="0"/>${series(0, 'Effect size', `${fill('B86E00')}<c:invertIfNegative val="0"/>${shown(true, false, '0.00')}${ref('cat', `Summary!$A$17:$A$${16 + tests.length}`, tests.map((f) => TEMPLATES[f.key].title))}${ref('val', `Summary!$B$17:$B$${16 + tests.length}`, tests.map((f) => f.d))}`)}<c:gapWidth val="120"/><c:axId val="1"/><c:axId val="2"/></c:barChart>${axes('Test', 'Cohen’s d', '0.0')}`;

  const [alpha, quality] = [a.topography.alpha, a.quality];
  return build([
    {
      name: 'Summary', rows: summary, widths: [40, 34], bold: [0, 9, 15],
      charts: [
        { xml: chart('Time in each state', pie, true), from: [3, 0], to: [10, 18] },
        ...(tests.length ? [{ xml: chart('How large each effect is', bars, false), from: [11, 0] as [number, number], to: [20, 18] as [number, number] }] : []),
        { xml: chart('Probability of each state over time', lines, true), from: [3, 19], to: [20, 40] },
      ],
    },
    {
      name: 'Timeline', widths: [10, 14, 14, 12, 12, 12, 12, 12, 24], bold: [0],
      rows: [['Seconds', 'Decoded', 'Label', 'Confidence', ...STATE_NAMES, 'Unlike the training data'],
        ...a.t.map((t, i): Cell[] => [t, STATE_NAMES[a.state[i]], STATE_NAMES[a.truth[i]] ?? '', Math.max(...a.p[i]), ...a.p[i], a.novel[i] ? 'Yes' : 'No'])],
    },
    { name: 'Segments', widths: [14, 12, 12, 12], bold: [0], rows: [['State', 'Start (s)', 'End (s)', 'Confidence'], ...a.segments.map((s): Cell[] => [STATE_NAMES[s.state], s.start, s.end, s.confidence])] },
    {
      name: 'Findings', widths: [40, 20, 12, 12, 12, 14, 14, 90], bold: [0],
      rows: [['Test', 'Result', 'p-value', 'Cohen’s d', 'z', 'Windows (1)', 'Windows (2)', 'In words'],
        ...a.findings.map((f): Cell[] => [TEMPLATES[f.key].title, VERDICTS[f.verdict], f.p, f.d, f.z, ...f.n, statement(f)])],
    },
    {
      name: 'Electrodes', widths: [12, 14, 12, 26, 26, 26, 26], bold: [0],
      rows: [['Electrode', 'Status', 'Quality', ...STATE_NAMES.map((s) => `Alpha, ${s.toLowerCase()} (log10)`)],
        ...spec.channels.map((c, i): Cell[] => [c, !a.present[i] ? 'Estimated' : a.bad.includes(c) ? 'Rejected' : 'Good', a.present[i] ? quality[i] : null, ...alpha.map((m) => m?.[i])])],
    },
    { name: 'Changes', widths: [16, 14, 14, 14, 14], bold: [0], rows: [['From / to', ...STATE_NAMES], ...a.transitions.map((r, i): Cell[] => [STATE_NAMES[i], ...r])] },
  ]);
}

export const json = (e: Experiment, spec: ModelSpec) =>
  JSON.stringify({ format: 'aurora-analysis', version: 1, states: spec.states, channels: spec.channels, ...e, created: new Date(e.created).toISOString() }, null, 1);
