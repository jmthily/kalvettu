/** Tiny PDF fixtures for conversion tests. */

export function buildTextPdf(pages: string[]): Buffer {
  const objects: string[] = [];
  const pageIds: number[] = [];
  let nextId = 3;
  const fontId = nextId++;
  objects[fontId] =
    `${fontId} 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n`;

  for (const text of pages) {
    const contentId = nextId++;
    const pageId = nextId++;
    const stream = `BT /F1 24 Tf 40 200 Td (${escapePdf(text)}) Tj ET`;
    objects[contentId] =
      `${contentId} 0 obj << /Length ${stream.length} >> stream\n${stream}\nendstream endobj\n`;
    objects[pageId] =
      `${pageId} 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 300 400] /Contents ${contentId} 0 R /Resources << /Font << /F1 ${fontId} 0 R >> >> >> endobj\n`;
    pageIds.push(pageId);
  }

  objects[1] = `1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n`;
  objects[2] =
    `2 0 obj << /Type /Pages /Kids [${pageIds
      .map((id) => `${id} 0 R`)
      .join(' ')}] /Count ${pageIds.length} >> endobj\n`;

  return assemblePdf(objects, nextId);
}

export function buildJpegPdf(jpeg: Buffer, width: number, height: number): Buffer {
  const imageHeader =
    `5 0 obj << /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >> stream\n`;
  const content = `q ${width} 0 0 ${height} 0 0 cm /Im0 Do Q`;
  const objects: string[] = [];
  objects[1] = `1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n`;
  objects[2] = `2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n`;
  objects[3] =
    `3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Contents 4 0 R /Resources << /XObject << /Im0 5 0 R >> >> >> endobj\n`;
  objects[4] =
    `4 0 obj << /Length ${content.length} >> stream\n${content}\nendstream endobj\n`;

  const prefix = Buffer.from(
    `%PDF-1.4\n${objects[1]}${objects[2]}${objects[3]}${objects[4]}${imageHeader}`,
    'utf8',
  );
  const suffix = Buffer.from(`\nendstream endobj\ntrailer << /Size 6 /Root 1 0 R >>\n%%EOF\n`, 'utf8');
  return Buffer.concat([prefix, jpeg, suffix]);
}

export function buildEncryptedPdf(): Buffer {
  return Buffer.from(`%PDF-1.4
1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj
2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj
3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] >> endobj
4 0 obj << /Filter /Standard /V 1 /R 2 /O (xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx) /U (yyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyy) /P -4 >> endobj
trailer << /Size 5 /Root 1 0 R /Encrypt 4 0 R >>
%%EOF
`);
}

function assemblePdf(objects: string[], size: number): Buffer {
  let body = '%PDF-1.4\n';
  for (let i = 1; i < size; i += 1) {
    body += objects[i] ?? '';
  }
  body += `trailer << /Size ${size} /Root 1 0 R >>\n%%EOF\n`;
  return Buffer.from(body, 'utf8');
}

function escapePdf(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}
