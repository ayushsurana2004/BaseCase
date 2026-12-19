/**
 * Builds question-specific required test base cases from starterCode, description constraints,
 * and sample inputs/examples, rather than showing the same static buttons for every problem.
 */

function splitTopLevelCommas(str) {
  const parts = [];
  let cur = '';
  let depth = 0;
  let inQuote = false;
  let quoteChar = '';
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (inQuote) {
      cur += ch;
      if (ch === quoteChar && str[i - 1] !== '\\') inQuote = false;
      continue;
    }
    if (ch === '"' || ch === "'") {
      inQuote = true;
      quoteChar = ch;
      cur += ch;
    } else if (ch === '[' || ch === '{' || ch === '(') {
      depth++;
      cur += ch;
    } else if (ch === ']' || ch === '}' || ch === ')') {
      depth = Math.max(0, depth - 1);
      cur += ch;
    } else if (ch === ',' && depth === 0) {
      parts.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts;
}

function parseExamplesFromDescription(description) {
  if (!description) return [];
  const examples = [];
  const lines = description.split('\n').map((l) => l.trim()).filter(Boolean);
  let current = null;

  for (const line of lines) {
    if (/^Example\s*\d*\s*:/i.test(line)) {
      if (current && current.input) examples.push(current);
      current = { title: line.replace(/:$/, ''), input: '', output: '' };
      continue;
    }
    if (/^Constraints\s*:/i.test(line) || /^Follow[- ]up\s*:/i.test(line)) {
      if (current && current.input) examples.push(current);
      current = null;
      break;
    }
    if (!current) continue;
    if (/^Input\s*:/i.test(line)) {
      const raw = line.replace(/^Input\s*:\s*/i, '');
      const parts = splitTopLevelCommas(raw).map((p) =>
        p.replace(/^[a-zA-Z_][a-zA-Z0-9_]*\s*=\s*/, '').trim()
      );
      current.input = parts.join('\n');
    } else if (/^Output\s*:/i.test(line)) {
      current.output = line.replace(/^Output\s*:\s*/i, '').trim();
    }
  }
  if (current && current.input) examples.push(current);
  return examples;
}

function detectParamKinds(detail) {
  if (detail?.starterCode) {
    try {
      const parsed = JSON.parse(detail.starterCode);
      const py = parsed.Python || '';
      const pyMatch = py.match(/def\s+\w+\s*\(\s*self\s*,?\s*([^)]*)\)/);
      if (pyMatch) {
        const rawParams = splitTopLevelCommas(pyMatch[1]).filter(Boolean);
        if (rawParams.length > 0) {
          return rawParams.map((p) => {
            const [namePart, typePart = ''] = p.split(':').map((s) => s.trim());
            const t = typePart.toLowerCase();
            if (t.includes('list[list[int]]')) return { name: namePart, kind: 'int_matrix' };
            if (t.includes('list[str]')) return { name: namePart, kind: 'str_array' };
            if (t.includes('list[int]')) return { name: namePart, kind: 'int_array' };
            if (t.includes('treenode')) return { name: namePart, kind: 'tree' };
            if (t.includes('listnode')) return { name: namePart, kind: 'linked_list' };
            if (t.includes('str')) return { name: namePart, kind: 'string' };
            if (t.includes('bool')) return { name: namePart, kind: 'bool' };
            if (t.includes('int') || t.includes('float')) return { name: namePart, kind: 'int' };
            return { name: namePart, kind: 'unknown' };
          });
        }
      }

      const cpp = parsed['C++'] || '';
      const cppMatch = cpp.match(/public:\s*[\w:<>*&\s]+\s+\w+\s*\(([^)]*)\)/);
      if (cppMatch) {
        const rawParams = splitTopLevelCommas(cppMatch[1]).filter(Boolean);
        if (rawParams.length > 0) {
          return rawParams.map((p) => {
            const low = p.toLowerCase();
            const name = p.trim().split(/\s+/).pop()?.replace(/[*&]/g, '') || 'arg';
            if (low.includes('vector<vector<int>>')) return { name, kind: 'int_matrix' };
            if (low.includes('vector<string>')) return { name, kind: 'str_array' };
            if (low.includes('vector<int>')) return { name, kind: 'int_array' };
            if (low.includes('treenode')) return { name, kind: 'tree' };
            if (low.includes('listnode')) return { name, kind: 'linked_list' };
            if (low.includes('string')) return { name, kind: 'string' };
            if (low.includes('bool')) return { name, kind: 'bool' };
            if (low.includes('int') || low.includes('long') || low.includes('double')) {
              return { name, kind: 'int' };
            }
            return { name, kind: 'unknown' };
          });
        }
      }
    } catch {
      // ignore malformed starterCode JSON
    }
  }

  // Fallback: infer from sampleInput lines
  if (detail?.sampleInput) {
    const lines = detail.sampleInput.split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length > 0) {
      return lines.map((line, idx) => {
        if (line.startsWith('[[')) return { name: `mat${idx}`, kind: 'int_matrix' };
        if (line.startsWith('[')) {
          return line.includes('"')
            ? { name: `arr${idx}`, kind: 'str_array' }
            : { name: `arr${idx}`, kind: 'int_array' };
        }
        if (line.startsWith('"') || isNaN(Number(line))) return { name: `s${idx}`, kind: 'string' };
        return { name: `n${idx}`, kind: 'int' };
      });
    }
  }

  return [];
}

function analyzeConstraints(description = '', sampleInput = '') {
  const lower = description.toLowerCase();
  const cIdx = lower.indexOf('constraints');
  const text = cIdx >= 0 ? lower.slice(cIdx) : lower;

  const allowsEmpty =
    /0\s*<=?\s*[\w.]*\.?(?:length|size|n\b|nodes)/.test(text) ||
    /can be empty|empty array|empty string|empty list|null/.test(text);

  const minLenTwo = /2\s*<=?\s*[\w.]*\.?(?:length|size)/.test(text);
  const minOne = /1\s*<=?\s*[\w.]*\.?(?:length|size|n\b|x\b|k\b)/.test(text);

  const allowsNegative =
    /-\s*\d+(?:\^\d+)?\s*<=?/.test(text) ||
    /(?:^|[\s[,])-+\d+/.test(sampleInput || '');

  const allowsZero =
    /0\s*<=?\s*(?:n\b|x\b|k\b|target|val|num)/.test(text) || allowsNegative;

  const uniqueElements = /\bunique\b|\bdistinct\b|no duplicates/.test(text);

  return { allowsEmpty, minLenTwo, minOne, allowsNegative, allowsZero, uniqueElements };
}

function buildLine(kind, variant, constraints) {
  switch (kind) {
    case 'int_array':
    case 'linked_list':
    case 'tree':
      if (variant === 'empty') return '[]';
      if (variant === 'single') return '[1]';
      if (variant === 'min2') return '[1,2]';
      if (variant === 'negatives') return '[-1,-2,-3]';
      if (variant === 'duplicates') return '[1,1,1]';
      return '[1]';
    case 'int_matrix':
      if (variant === 'empty') return '[[]]';
      if (variant === 'single') return '[[1]]';
      if (variant === 'negatives') return '[[-1,-2],[-3,-4]]';
      return '[[1]]';
    case 'str_array':
      if (variant === 'empty') return '[]';
      if (variant === 'single') return '["a"]';
      if (variant === 'duplicates') return '["a","a"]';
      return '["a"]';
    case 'string':
      if (variant === 'empty') return '""';
      if (variant === 'single') return '"a"';
      if (variant === 'min2') return '"ab"';
      if (variant === 'duplicates') return '"aaaa"';
      return '"a"';
    case 'int':
      if (variant === 'zero') return '0';
      if (variant === 'negatives') return '-1';
      if (variant === 'empty' || variant === 'single' || variant === 'min2' || variant === 'min1') {
        return constraints.allowsZero && variant === 'empty' ? '0' : '1';
      }
      return '1';
    case 'bool':
      return 'true';
    default:
      return '';
  }
}

export function buildBaseCasesForQuestion(detail) {
  if (!detail) return [];

  const cases = [];
  const seenInputs = new Set();

  const addCase = (label, stdin, expected = '', isSample = false) => {
    const clean = (stdin || '').trim();
    if (!clean || seenInputs.has(clean)) return;
    seenInputs.add(clean);
    cases.push({ label, stdin: clean, expected: (expected || '').trim(), isSample });
  };

  if (detail.sampleInput) {
    addCase('Sample', detail.sampleInput, detail.sampleOutput || '', true);
  }

  // Add Example 2 (and Example 3 if present) from description when distinct
  const examples = parseExamplesFromDescription(detail.description);
  examples.forEach((ex, i) => {
    if (i === 0 && detail.sampleInput) return;
    if (cases.length < 3) {
      addCase(`Ex ${i + 1}`, ex.input, ex.output, true);
    }
  });

  const params = detectParamKinds(detail);
  if (params.length === 0 || params.some((p) => p.kind === 'unknown')) {
    return cases;
  }

  const constraints = analyzeConstraints(detail.description, detail.sampleInput);
  const primary = params[0].kind;
  const makeMulti = (variant) => params.map((p) => buildLine(p.kind, variant, constraints)).join('\n');

  if (primary === 'int_array' || primary === 'int_matrix' || primary === 'str_array') {
    if (constraints.allowsEmpty) {
      addCase(primary === 'int_matrix' ? 'Empty [[]]' : 'Empty []', makeMulti('empty'));
    }
    if (constraints.minLenTwo) {
      addCase('Min (len 2)', makeMulti('min2'));
    } else {
      addCase(primary === 'int_matrix' ? '1x1 [[1]]' : 'Single [1]', makeMulti('single'));
    }
    if (constraints.allowsNegative && primary !== 'str_array') {
      addCase('Negatives', makeMulti('negatives'));
    }
    if (!constraints.uniqueElements) {
      addCase('Duplicates', makeMulti('duplicates'));
    }
  } else if (primary === 'string') {
    if (constraints.allowsEmpty) {
      addCase('Empty ""', makeMulti('empty'));
    }
    if (constraints.minLenTwo) {
      addCase('Min "ab"', makeMulti('min2'));
    } else {
      addCase('Single "a"', makeMulti('single'));
    }
    if (!constraints.uniqueElements) {
      addCase('Repeated "aaaa"', makeMulti('duplicates'));
    }
  } else if (primary === 'linked_list' || primary === 'tree') {
    addCase('Empty []', makeMulti('empty'));
    addCase('Single [1]', makeMulti('single'));
  } else if (primary === 'int') {
    if (constraints.allowsZero) {
      addCase('Zero (0)', makeMulti('zero'));
    }
    if (constraints.minOne || !constraints.allowsZero) {
      addCase('Min (1)', makeMulti('min1'));
    }
    if (constraints.allowsNegative) {
      addCase('Negative (-1)', makeMulti('negatives'));
    }
  }

  return cases;
}
