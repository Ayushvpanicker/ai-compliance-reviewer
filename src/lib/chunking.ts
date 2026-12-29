export const DEFAULT_CHUNK_SIZE = 1000;
export const DEFAULT_CHUNK_OVERLAP = 150;

export interface TextChunk {
  chunkIndex: number;
  content: string;
  tokenCount: number;
}

export interface ChunkDocumentOptions {
  maxChars?: number;
  overlapChars?: number;
}

export function estimateTokenCount(text: string): number {
  if (!text.trim()) {
    return 0;
  }

  return Math.max(1, Math.ceil(text.length / 4));
}

function extractTailOverlap(text: string, maxOverlap: number): string {
  if (maxOverlap <= 0 || text.length === 0) {
    return "";
  }

  if (text.length <= maxOverlap) {
    return text.trim();
  }

  const rawStart = text.length - maxOverlap;
  const candidate = text.slice(rawStart);

  // Advance to the first whitespace boundary inside the overlap window
  // so repeated context does not begin mid-word when a space is available.
  const firstWhitespace = candidate.search(/\s/);
  if (firstWhitespace >= 0 && firstWhitespace < candidate.length - 1) {
    return candidate.slice(firstWhitespace + 1).trim();
  }

  return candidate.trim();
}

function findWindowEnd(
  text: string,
  start: number,
  maxEnd: number
): number {
  if (maxEnd >= text.length) {
    return text.length;
  }

  const windowLength = maxEnd - start;
  const minPreferredEnd = start + Math.floor(windowLength * 0.5);
  const window = text.slice(start, maxEnd);

  // Prefer ending on sentence punctuation followed by whitespace.
  let bestSentenceEnd = -1;
  const sentenceBreak = /[.!?]\s+/g;
  let match: RegExpExecArray | null = sentenceBreak.exec(window);
  while (match !== null) {
    const candidateEnd = start + match.index + 1;
    if (candidateEnd >= minPreferredEnd) {
      bestSentenceEnd = candidateEnd;
    }
    match = sentenceBreak.exec(window);
  }

  if (bestSentenceEnd > start) {
    return bestSentenceEnd;
  }

  // Next prefer a whitespace boundary in the latter half of the window.
  for (let i = maxEnd; i >= minPreferredEnd; i -= 1) {
    if (/\s/.test(text[i] ?? "")) {
      return i;
    }
  }

  return maxEnd;
}

function advanceOverlapStart(
  text: string,
  windowStart: number,
  windowEnd: number,
  overlapChars: number
): number {
  if (overlapChars <= 0) {
    return windowEnd;
  }

  const rawNext = Math.max(windowStart + 1, windowEnd - overlapChars);
  let aligned = rawNext;

  // Snap forward past a partial word while preserving strict progress.
  while (
    aligned < windowEnd &&
    aligned > windowStart &&
    !/\s/.test(text[aligned - 1] ?? "")
  ) {
    aligned += 1;
  }

  while (aligned < windowEnd && /\s/.test(text[aligned] ?? "")) {
    aligned += 1;
  }

  if (aligned >= windowEnd) {
    return Math.max(windowStart + 1, rawNext);
  }

  return aligned;
}

function splitLongParagraph(
  paragraph: string,
  maxChars: number,
  overlapChars: number
): string[] {
  const pieces: string[] = [];
  let start = 0;

  while (start < paragraph.length) {
    while (start < paragraph.length && /\s/.test(paragraph[start] ?? "")) {
      start += 1;
    }

    if (start >= paragraph.length) {
      break;
    }

    const maxEnd = Math.min(start + maxChars, paragraph.length);
    const end = findWindowEnd(paragraph, start, maxEnd);
    const slice = paragraph.slice(start, end).trim();

    if (slice.length > 0) {
      pieces.push(slice);
    }

    if (end >= paragraph.length) {
      break;
    }

    const nextStart = advanceOverlapStart(paragraph, start, end, overlapChars);
    start = nextStart > start ? nextStart : end;
  }

  return pieces;
}

export function chunkDocumentText(
  content: string,
  options?: ChunkDocumentOptions
): TextChunk[] {
  const maxChars = options?.maxChars ?? DEFAULT_CHUNK_SIZE;
  const overlapChars = options?.overlapChars ?? DEFAULT_CHUNK_OVERLAP;

  if (!Number.isInteger(maxChars) || maxChars < 1) {
    throw new RangeError(
      `maxChars must be a positive integer, received ${maxChars}.`
    );
  }

  if (
    !Number.isInteger(overlapChars) ||
    overlapChars < 0 ||
    overlapChars >= maxChars
  ) {
    throw new RangeError(
      `overlapChars must be an integer in [0, maxChars - 1], received ${overlapChars}.`
    );
  }

  const normalized = content.replace(/\r\n?/g, "\n").trim();
  if (!normalized) {
    return [];
  }

  const paragraphs = normalized
    .split(/\n\s*\n+/)
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => paragraph.length > 0);

  const rawChunks: string[] = [];
  let current = "";

  const flushCurrent = (): void => {
    const trimmed = current.trim();
    if (trimmed.length > 0) {
      rawChunks.push(trimmed);
    }
    current = "";
  };

  for (const paragraph of paragraphs) {
    if (paragraph.length > maxChars) {
      const carry = current.trim();
      if (carry.length > 0) {
        flushCurrent();
      }

      const longPieces = splitLongParagraph(paragraph, maxChars, overlapChars);
      for (const piece of longPieces) {
        rawChunks.push(piece);
      }

      continue;
    }

    if (!current) {
      current = paragraph;
      continue;
    }

    const combined = `${current}\n\n${paragraph}`;
    if (combined.length <= maxChars) {
      current = combined;
      continue;
    }

    const completedChunk = current.trim();
    rawChunks.push(completedChunk);

    const maxAllowedOverlap = Math.min(
      overlapChars,
      Math.max(0, maxChars - paragraph.length - 2)
    );
    const overlap = extractTailOverlap(completedChunk, maxAllowedOverlap);
    current = overlap ? `${overlap}\n\n${paragraph}` : paragraph;
  }

  flushCurrent();

  return rawChunks.map((chunkContent, chunkIndex) => ({
    chunkIndex,
    content: chunkContent,
    tokenCount: estimateTokenCount(chunkContent),
  }));
}
