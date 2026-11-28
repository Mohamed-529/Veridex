/**
 * Zero-dependency browser & Node.js PDF / TXT / MD Specification Text Extractor.
 * Decompresses FlateDecode streams via standard Web Streams `DecompressionStream`
 * and extracts readable text from PDF `BT ... ET` text operators (`Tj`, `TJ`, `'`, `"`)
 * without exposing raw PDF binary structure (%PDF, obj, xref, FlateDecode).
 */

export interface ExtractedSpecResult {
  text: string;
  fileType: 'PDF' | 'TEXT';
  extractedWordCount: number;
  warning?: string;
}

const PDF_NOISE_LINE_RX =
  /^(?:%PDF-|xref|trailer|startxref|%%EOF|\d+\s+\d+\s+obj|endobj|stream|endstream|<<.*>>|\/\w+(?:\s+\/\w+)*)$/i;

function decodePdfLiteralString(raw: string): string {
  // Handle UTF-16BE BOM (\xFE\xFF)
  if (raw.length >= 2 && raw.charCodeAt(0) === 0xfe && raw.charCodeAt(1) === 0xff) {
    let out = '';
    for (let i = 2; i + 1 < raw.length; i += 2) {
      const code = (raw.charCodeAt(i) << 8) | raw.charCodeAt(i + 1);
      if (code >= 0x20 || code === 0x0a || code === 0x09) {
        out += String.fromCharCode(code);
      }
    }
    return out;
  }

  let out = '';
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch !== '\\') {
      out += ch;
      continue;
    }
    const next = raw[i + 1];
    if (next === undefined) break;
    i++;
    switch (next) {
      case 'n':
        out += '\n';
        break;
      case 'r':
        out += ' ';
        break;
      case 't':
        out += ' ';
        break;
      case 'b':
      case 'f':
        break;
      case '(':
      case ')':
      case '\\':
        out += next;
        break;
      case '\r':
        if (raw[i + 1] === '\n') i++;
        break;
      case '\n':
        break;
      default: {
        // Octal escape \ddd
        if (/[0-7]/.test(next)) {
          const octMatch = raw.slice(i, i + 3).match(/^[0-7]{1,3}/);
          if (octMatch) {
            const code = parseInt(octMatch[0], 8);
            if (code >= 0x20 && code <= 0x7e) {
              out += String.fromCharCode(code);
            }
            i += octMatch[0].length - 1;
            break;
          }
        }
        out += next;
      }
    }
  }
  return out;
}

function decodePdfHexString(hex: string): string {
  const clean = hex.replace(/\s+/g, '');
  if (clean.length < 2 || clean.length % 2 !== 0) return '';

  // UTF-16BE BOM FEFF
  if (clean.toUpperCase().startsWith('FEFF') && clean.length >= 8) {
    let out = '';
    for (let i = 4; i + 3 < clean.length; i += 4) {
      const code = parseInt(clean.slice(i, i + 4), 16);
      if (code >= 0x20 && code <= 0xffff) {
        out += String.fromCharCode(code);
      }
    }
    return out;
  }

  // Try 2-byte UTF-16BE if every high byte is 00
  if (clean.length >= 4 && clean.length % 4 === 0) {
    let looksUtf16 = true;
    for (let i = 0; i < clean.length; i += 4) {
      if (clean.slice(i, i + 2) !== '00') {
        looksUtf16 = false;
        break;
      }
    }
    if (looksUtf16) {
      let out = '';
      for (let i = 0; i < clean.length; i += 4) {
        const code = parseInt(clean.slice(i + 2, i + 4), 16);
        if (code >= 0x20 && code <= 0x7e) out += String.fromCharCode(code);
      }
      return out;
    }
  }

  let out = '';
  for (let i = 0; i + 1 < clean.length; i += 2) {
    const code = parseInt(clean.slice(i, i + 2), 16);
    if (code >= 0x20 && code <= 0x7e) {
      out += String.fromCharCode(code);
    }
  }
  return out;
}

function extractBalancedParen(src: string, openIdx: number): { content: string; endIdx: number } {
  let depth = 0;
  let content = '';
  for (let i = openIdx; i < src.length; i++) {
    const ch = src[i];
    if (ch === '\\' && i + 1 < src.length) {
      content += ch + src[i + 1];
      i++;
      continue;
    }
    if (ch === '(') {
      if (depth > 0) content += ch;
      depth++;
      continue;
    }
    if (ch === ')') {
      depth--;
      if (depth === 0) {
        return { content, endIdx: i };
      }
      content += ch;
      continue;
    }
    content += ch;
  }
  return { content, endIdx: src.length - 1 };
}

function extractReadableTextFromPdfStream(streamText: string): string {
  const chunks: string[] = [];

  // Process BT...ET text blocks when present; otherwise scan full decoded stream
  const btBlocks: string[] = [];
  const btRx = /\bBT\b([\s\S]*?)\bET\b/g;
  let m: RegExpExecArray | null;
  while ((m = btRx.exec(streamText)) !== null) {
    btBlocks.push(m[1]);
  }
  const blocksToScan = btBlocks.length > 0 ? btBlocks : [streamText];

  for (const block of blocksToScan) {
    let i = 0;
    let lineBuf = '';

    const flushLine = () => {
      const cleaned = lineBuf.replace(/\s+/g, ' ').trim();
      if (cleaned) chunks.push(cleaned);
      lineBuf = '';
    };

    while (i < block.length) {
      const ch = block[i];

      if (ch === '(') {
        const { content, endIdx } = extractBalancedParen(block, i);
        const decoded = decodePdfLiteralString(content);
        // Check what operator follows the literal string
        const tail = block.slice(endIdx + 1, endIdx + 12);
        if (/^\s*(?:Tj|'|"|TJ)/.test(tail) || btBlocks.length > 0) {
          lineBuf += decoded;
          if (/^\s*(?:'|")/.test(tail)) {
            flushLine();
          }
        }
        i = endIdx + 1;
        continue;
      }

      if (ch === '[') {
        const closeBracket = block.indexOf(']', i + 1);
        if (closeBracket !== -1) {
          const afterBracket = block.slice(closeBracket + 1, closeBracket + 8);
          if (/^\s*TJ\b/.test(afterBracket)) {
            const inner = block.slice(i + 1, closeBracket);
            let j = 0;
            while (j < inner.length) {
              if (inner[j] === '(') {
                const { content, endIdx } = extractBalancedParen(inner, j);
                lineBuf += decodePdfLiteralString(content);
                j = endIdx + 1;
              } else if (inner[j] === '<' && inner[j + 1] !== '<') {
                const endHex = inner.indexOf('>', j + 1);
                if (endHex !== -1) {
                  lineBuf += decodePdfHexString(inner.slice(j + 1, endHex));
                  j = endHex + 1;
                } else {
                  j++;
                }
              } else if (/[-\d]/.test(inner[j])) {
                const numMatch = inner.slice(j).match(/^-?\d+(?:\.\d+)?/);
                if (numMatch) {
                  const kern = parseFloat(numMatch[0]);
                  if (kern <= -110 && lineBuf && !lineBuf.endsWith(' ')) {
                    lineBuf += ' ';
                  }
                  j += numMatch[0].length;
                } else {
                  j++;
                }
              } else {
                j++;
              }
            }
            i = closeBracket + 1;
            continue;
          }
        }
      }

      if (ch === '<' && block[i + 1] !== '<') {
        const endHex = block.indexOf('>', i + 1);
        if (endHex !== -1 && endHex - i < 2048) {
          const afterHex = block.slice(endHex + 1, endHex + 8);
          if (/^\s*Tj\b/.test(afterHex)) {
            lineBuf += decodePdfHexString(block.slice(i + 1, endHex));
            i = endHex + 1;
            continue;
          }
        }
      }

      // Line movement operators in PDF (Td, TD, T*, Tm)
      if (
        (ch === 'T' && (block[i + 1] === 'd' || block[i + 1] === 'D' || block[i + 1] === '*')) ||
        (ch === 'T' && block[i + 1] === 'm')
      ) {
        if (lineBuf && !lineBuf.endsWith(' ')) {
          lineBuf += ' ';
        }
      }

      i++;
    }
    flushLine();
  }

  return chunks.join('\n');
}

async function inflatePdfBytes(slice: Uint8Array): Promise<string | null> {
  if (typeof DecompressionStream === 'undefined') return null;

  for (const format of ['deflate', 'deflate-raw'] as const) {
    try {
      const ds = new DecompressionStream(format);
      const writer = ds.writable.getWriter();
      const copy = new Uint8Array(slice.byteLength);
      copy.set(slice);
      const writeDone = writer.write(copy).then(() => writer.close());
      const buf = await new Response(ds.readable).arrayBuffer();
      await writeDone;
      return new TextDecoder('latin1').decode(buf);
    } catch {
      // Try next compression format
    }
  }
  return null;
}

/**
 * Extracts clean human-readable specification text from PDF bytes.
 * Supports both FlateDecode compressed streams and uncompressed PDFs.
 */
export async function extractReadableTextFromPdfBytes(
  bytes: Uint8Array
): Promise<ExtractedSpecResult> {
  const latin1 = new TextDecoder('latin1').decode(bytes);
  const extractedParts: string[] = [];

  // 1. Scan all stream ... endstream sections inside the PDF
  let searchPos = 0;
  while (searchPos < latin1.length) {
    const streamTokenIdx = latin1.indexOf('stream', searchPos);
    if (streamTokenIdx === -1) break;

    // Ensure "stream" is a standalone PDF keyword (preceded by newline/whitespace/>)
    const prevChar = streamTokenIdx > 0 ? latin1[streamTokenIdx - 1] : '\n';
    if (!/[\r\n\s>]/.test(prevChar)) {
      searchPos = streamTokenIdx + 6;
      continue;
    }

    let dataStart = streamTokenIdx + 6;
    if (latin1[dataStart] === '\r' && latin1[dataStart + 1] === '\n') {
      dataStart += 2;
    } else if (latin1[dataStart] === '\n' || latin1[dataStart] === '\r') {
      dataStart += 1;
    } else {
      searchPos = streamTokenIdx + 6;
      continue;
    }

    const endStreamIdx = latin1.indexOf('endstream', dataStart);
    if (endStreamIdx === -1) break;

    let dataEnd = endStreamIdx;
    while (dataEnd > dataStart && (latin1[dataEnd - 1] === '\n' || latin1[dataEnd - 1] === '\r')) {
      dataEnd--;
    }

    const headerSlice = latin1.slice(Math.max(0, streamTokenIdx - 400), streamTokenIdx);
    const isFlate = /\/FlateDecode\b/i.test(headerSlice) || (bytes[dataStart] === 0x78 && (bytes[dataStart + 1] === 0x9c || bytes[dataStart + 1] === 0x01 || bytes[dataStart + 1] === 0xda));

    let streamContent: string | null = null;
    if (isFlate && dataEnd > dataStart) {
      streamContent = await inflatePdfBytes(bytes.subarray(dataStart, dataEnd));
    }
    if (!streamContent) {
      streamContent = latin1.slice(dataStart, dataEnd);
    }

    const textFromStream = extractReadableTextFromPdfStream(streamContent);
    if (textFromStream.trim()) {
      extractedParts.push(textFromStream);
    }

    searchPos = endStreamIdx + 9;
  }

  // 2. Fallback: extract any top-level BT...ET outside streams if needed
  if (extractedParts.length === 0) {
    const directText = extractReadableTextFromPdfStream(latin1);
    if (directText.trim()) {
      extractedParts.push(directText);
    }
  }

  const cleanedLines = extractedParts
    .join('\n')
    .split(/\r?\n/)
    .map((line) => line.replace(/[^\x20-\x7E]/g, ' ').replace(/\s+/g, ' ').trim())
    .filter((line) => line.length >= 2 && !PDF_NOISE_LINE_RX.test(line));

  const finalText = cleanedLines.join('\n').trim().slice(0, 6000);
  const words = finalText.match(/[a-zA-Z0-9]{2,}/g) ?? [];

  if (words.length < 2) {
    return {
      text: '',
      fileType: 'PDF',
      extractedWordCount: 0,
      warning:
        'Could not extract selectable text from this PDF (it may be a scanned image PDF). Paste your specification words directly into the text box.',
    };
  }

  return {
    text: finalText,
    fileType: 'PDF',
    extractedWordCount: words.length,
  };
}

/**
 * Unified spec file reader supporting `.pdf`, `.txt`, and `.md`.
 */
export async function extractTextFromSpecFile(file: File): Promise<ExtractedSpecResult> {
  const isPdf =
    file.name.toLowerCase().endsWith('.pdf') ||
    file.type === 'application/pdf';

  if (isPdf) {
    const buffer = await file.arrayBuffer();
    return extractReadableTextFromPdfBytes(new Uint8Array(buffer));
  }

  const rawText = await file.text();
  const cleaned = rawText
    .replace(/[^\x20-\x7E\n\r\t]/g, ' ')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, 6000);
  const words = cleaned.match(/[a-zA-Z0-9]{2,}/g) ?? [];

  return {
    text: cleaned,
    fileType: 'TEXT',
    extractedWordCount: words.length,
    warning:
      words.length === 0
        ? 'The uploaded specification file is empty.'
        : undefined,
  };
}
