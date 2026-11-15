import en from '../../../../public/i18n/en.json';
import km from '../../../../public/i18n/km.json';

type Tree = { [key: string]: string | Tree };

/** Every leaf as 'a.b.c' → text. */
function flatten(tree: Tree, prefix = ''): Map<string, string> {
  const out = new Map<string, string>();
  for (const [key, value] of Object.entries(tree)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'string') {
      out.set(path, value);
    } else {
      for (const [k, v] of flatten(value, path)) out.set(k, v);
    }
  }
  return out;
}

function placeholders(text: string): string[] {
  return [...text.matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((m) => m[1]!).sort();
}

describe('translations', () => {
  const english = flatten(en as Tree);
  const khmer = flatten(km as Tree);

  it('Khmer has exactly the same keys as English', () => {
    const missing = [...english.keys()].filter((key) => !khmer.has(key));
    const extra = [...khmer.keys()].filter((key) => !english.has(key));
    expect(missing).toEqual([]);
    expect(extra).toEqual([]);
  });

  it('keeps every {{ placeholder }} in each translation', () => {
    const mismatched = [...english].filter(
      ([key, text]) =>
        JSON.stringify(placeholders(text)) !== JSON.stringify(placeholders(khmer.get(key) ?? '')),
    );
    expect(mismatched.map(([key]) => key)).toEqual([]);
  });

  it('has no empty texts', () => {
    const empty = [...english, ...khmer].filter(([, text]) => text.trim() === '');
    expect(empty).toEqual([]);
  });
});
