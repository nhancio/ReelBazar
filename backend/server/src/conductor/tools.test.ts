import assert from 'node:assert/strict';
import test from 'node:test';
import { getTool, llmTools, tools } from './tools';

test('registry is well-formed', () => {
  const names = tools.map((t) => t.name);
  assert.equal(new Set(names).size, names.length);
  for (const t of tools) {
    assert.ok(t.description.length > 10, t.name);
    assert.equal((t.parameters as { type?: string }).type, 'object', t.name);
    assert.equal(typeof t.run, 'function', t.name);
  }
});

test('lookup and LLM projection', () => {
  assert.ok(getTool('get_my_deals'));
  assert.equal(getTool('nope'), undefined);
  assert.deepEqual(llmTools().map((t) => t.name), tools.map((t) => t.name));
});

test('approval-gated tools are marked consequential', () => {
  for (const name of ['send_email', 'create_campaign', 'update_deal_stage', 'request_payout', 'link_social_account']) {
    assert.equal(getTool(name)?.consequential, true, name);
  }
  assert.equal(getTool('get_my_deals')?.consequential, false);
});
