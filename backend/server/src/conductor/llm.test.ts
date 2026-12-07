import assert from 'node:assert/strict';
import test from 'node:test';
import { toGeminiRequest } from './llm';

test('maps system, turns and tools to Gemini REST shape', () => {
  const req = toGeminiRequest({
    system: 'You are Conductor',
    turns: [
      { role: 'user', text: 'my deals?' },
      { role: 'model', functionCalls: [{ name: 'get_my_deals', args: {} }] },
      { role: 'tool', name: 'get_my_deals', response: [{ id: 'd1' }] },
      { role: 'model', text: 'You have one deal.' },
    ],
    tools: [{ name: 'get_my_deals', description: 'List deals', parameters: { type: 'object', properties: {} } }],
  }) as {
    systemInstruction: { parts: Array<{ text: string }> };
    contents: Array<{ role: string; parts: Array<Record<string, unknown>> }>;
    tools: Array<{ functionDeclarations: Array<{ name: string }> }>;
  };

  assert.equal(req.systemInstruction.parts[0].text, 'You are Conductor');
  assert.equal(req.contents[0].role, 'user');
  assert.equal(req.contents[1].parts[0].functionCall !== undefined, true);
  assert.equal(req.contents[2].parts[0].functionResponse !== undefined, true);
  assert.equal(req.contents[3].parts[0].text, 'You have one deal.');
  assert.equal(req.tools[0].functionDeclarations[0].name, 'get_my_deals');
});

test('omits tools when empty', () => {
  const req = toGeminiRequest({ system: 's', turns: [], tools: [] }) as Record<string, unknown>;
  assert.equal(req.tools, undefined);
});
