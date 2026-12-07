import assert from 'node:assert/strict';
import test from 'node:test';
import { runAgent, type AgentDeps } from './agent';
import type { LlmResult } from './llm';
import type { ConductorAction } from '@reelbazaar/config';

function deps(overrides: Partial<AgentDeps> = {}): Partial<AgentDeps> {
  return {
    memoryContext: async () => '',
    loadHistory: async () => [],
    remember: async () => ({ key: 'k', value: 'v', source: 'chat', confidence: 1, updatedAt: '' }),
    saveMessage: async () => {},
    createAction: async (a) => ({ id: 'act_1', status: 'proposed', createdAt: '', ...a }) as ConductorAction,
    runTool: async () => [{ id: 'deal_1' }],
    ...overrides,
  };
}

const results: LlmResult[] = [];
function fakeGenerate(...r: LlmResult[]) {
  results.length = 0;
  results.push(...r);
  return async () => results.shift() ?? { text: 'done', functionCalls: [] };
}

test('read-only tool runs inline and final text is returned', async () => {
  const calls: string[] = [];
  const out = await runAgent(
    { uid: 'u1', role: 'influencer', channel: 'web', threadId: 't1', text: 'my deals?' },
    deps({
      generate: fakeGenerate(
        { text: '', functionCalls: [{ name: 'get_my_deals', args: {} }] },
        { text: 'You have one deal.', functionCalls: [] },
      ),
      runTool: async (_ctx, tool) => {
        calls.push(tool.name);
        return [{ id: 'deal_1' }];
      },
    }),
  );
  assert.deepEqual(calls, ['get_my_deals']);
  assert.equal(out.reply, 'You have one deal.');
  assert.equal(out.proposedActions.length, 0);
});

test('consequential tool is proposed, never executed', async () => {
  let executed = false;
  const out = await runAgent(
    { uid: 'u1', role: 'brand', channel: 'whatsapp', threadId: 't1', text: 'email them' },
    deps({
      generate: fakeGenerate(
        { text: '', functionCalls: [{ name: 'send_email', args: { to: 'a@b.co', subject: 's', body: 'b' } }] },
        { text: 'I drafted it. Approve to send.', functionCalls: [] },
      ),
      runTool: async () => {
        executed = true;
        return {};
      },
    }),
  );
  assert.equal(executed, false);
  assert.equal(out.proposedActions.length, 1);
  assert.equal(out.proposedActions[0].kind, 'send_email');
  assert.equal(out.reply, 'I drafted it. Approve to send.');
});

test('prior thread history is prepended before the current user turn', async () => {
  let seenTurns: unknown[] = [];
  const out = await runAgent(
    { uid: 'u1', role: 'brand', channel: 'web', threadId: 't2', text: 'make it 30000' },
    deps({
      loadHistory: async () => [
        { role: 'user', text: 'draft a launch campaign' },
        { role: 'model', text: 'What budget should I set?' },
      ],
      generate: async ({ turns }) => {
        seenTurns = turns;
        return { text: 'Updated to ₹30,000.', functionCalls: [] };
      },
    }),
  );
  assert.equal(seenTurns.length, 3);
  assert.deepEqual(seenTurns[0], { role: 'user', text: 'draft a launch campaign' });
  assert.deepEqual(seenTurns[2], { role: 'user', text: 'make it 30000' });
  assert.equal(out.reply, 'Updated to ₹30,000.');
});
