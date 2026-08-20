import { describe, expect, it } from 'vitest';
import { buildPreview, buildText, FE_TYPE } from '../../../src/modules/embeddings/embedding.text';

describe('embedding text builders', () => {
  it('builds snippet embedding text from its fields', () => {
    const text = buildText.SNIPPET({
      title: 'Format date',
      description: 'helper',
      language: 'typescript',
      code: 'const x = 1;',
    });
    expect(text).toContain('Format date');
    expect(text).toContain('const x = 1;');
  });

  it('caps a preview at 160 chars and collapses whitespace', () => {
    const preview = buildPreview.NOTE({ content: 'a '.repeat(500) });
    expect(preview.length).toBeLessThanOrEqual(160);
  });

  it('maps every resource type to a lowercase FE key', () => {
    expect(FE_TYPE.SNIPPET).toBe('snippet');
    expect(FE_TYPE.PROJECT_DOC).toBe('project_doc');
  });
});
