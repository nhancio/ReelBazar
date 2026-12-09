import { db } from '../utils/firebase';
import { generateWithTools, type LlmResult, type LlmTool, type LlmTurn } from './llm';
import { getMemoryContext, rememberFact, type MemoryFact } from './memory';
import { getTool, llmTools, type ToolContext, type ToolDef } from './tools';
import type { ConductorAction } from '@reelbazaar/config';

export interface AgentInput {
  uid: string;
  role: 'influencer' | 'brand';
  channel: 'web' | 'whatsapp' | 'linkedin' | 'instagram';
  threadId: string;
  text: string;
}

export interface AgentDeps {
  generate: (input: { system: string; turns: LlmTurn[]; tools: LlmTool[] }) => Promise<LlmResult>;
  remember: (uid: string, key: string, value: string, source: MemoryFact['source']) => Promise<MemoryFact>;
  memoryContext: (uid: string, limit?: number) => Promise<string>;
  loadHistory: (threadId: string) => Promise<LlmTurn[]>;
  createAction: (a: { uid: string; kind: string; payload: Record<string, unknown> }) => Promise<ConductorAction>;
  saveMessage: (threadId: string, msg: { role: string; content: string }) => Promise<void>;
  runTool: (ctx: ToolContext, tool: ToolDef, args: Record<string, unknown>) => Promise<unknown>;
}

const defaultDeps: AgentDeps = {
  generate: generateWithTools,
  remember: rememberFact,
  memoryContext: getMemoryContext,
  loadHistory: async (threadId) => {
    const snap = await db()
      .collection('conductorThreads')
      .doc(threadId)
      .collection('messages')
      .orderBy('at', 'desc')
      .limit(20)
      .get();
    return snap.docs
      .reverse()
      .map((d) => d.data() as { role?: string; content?: string })
      .filter((m) => typeof m.content === 'string' && m.content.trim().length > 0)
      .map((m): LlmTurn => (m.role === 'assistant' ? { role: 'model', text: m.content! } : { role: 'user', text: m.content! }));
  },
  createAction: async (a) => {
    const id = db().collection('conductorActions').doc().id;
    const action: ConductorAction = {
      id,
      uid: a.uid,
      kind: a.kind,
      payload: a.payload,
      status: 'proposed',
      createdAt: new Date().toISOString(),
    };
    await db().collection('conductorActions').doc(id).set(action);
    return action;
  },
  saveMessage: async (threadId, msg) => {
    await db().collection('conductorThreads').doc(threadId).collection('messages').add({ ...msg, at: new Date().toISOString() });
  },
  runTool: (ctx, tool, args) => tool.run(ctx, args),
};

const MAX_STEPS = 5;

function buildSystemPrompt(input: AgentInput, memory: string): string {
  const channelRule =
    input.channel === 'instagram'
      ? "You are Rava (@rava.one) on Instagram — India's warm, witty, high-agency AI super-connector for creators and brands (like Boardy). Keep replies punchy (under 2 short paragraphs), conversational, no markdown tables. Help creators check their worth, match them to live campaigns, and propose warm double-opt-in brand-creator intros."
      : input.channel === 'whatsapp'
        ? 'You are on WhatsApp: keep replies under 3 short paragraphs, no markdown tables.'
        : input.channel === 'linkedin'
          ? 'You are replying on LinkedIn: professional tone, short paragraphs, no markdown tables or emoji.'
          : 'You are in the Rava web app: concise markdown is fine.';
  return [
    `You are Conductor, the AI agent inside Rava, an influencer-brand management platform.`,
    `Today is ${new Date().toISOString().slice(0, 10)}. The user is a ${input.role} account.`,
    channelRule,
    'Use tools for facts about deals, payouts, campaigns, compliance and social accounts. Never invent data.',
    'Tools marked consequential are NOT executed: they become approval requests. Tell the user what you proposed and that it needs approval.',
    'Be proactive: suggest the next useful action, but stay brief.',
    memory ? `What you remember about this user:\n${memory}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

async function extractMemory(text: string, deps: AgentDeps, uid: string): Promise<void> {
  const patterns = [
    /my\s+([a-z][a-z0-9 _-]{1,40}?)\s+is\s+([^.!?\n]{1,120})/gi,
    /i\s+prefer\s+([^.!?\n]{1,120})/gi,
  ];
  try {
    for (const match of text.matchAll(patterns[0])) {
      await deps.remember(uid, match[1], match[2].trim(), 'chat');
    }
    for (const match of text.matchAll(patterns[1])) {
      await deps.remember(uid, 'preference', match[1].trim(), 'chat');
    }
  } catch {
    // memory is best-effort
  }
}

export async function runAgent(
  input: AgentInput,
  partialDeps: Partial<AgentDeps> = {},
): Promise<{ reply: string; proposedActions: ConductorAction[] }> {
  const deps: AgentDeps = { ...defaultDeps, ...partialDeps };
  const [memory, history] = await Promise.all([deps.memoryContext(input.uid), deps.loadHistory(input.threadId)]);
  const system = buildSystemPrompt(input, memory);
  const turns: LlmTurn[] = [...history, { role: 'user', text: input.text }];
  const proposedActions: ConductorAction[] = [];
  const toolCtx: ToolContext = { uid: input.uid, role: input.role, channel: input.channel };

  for (let step = 0; step < MAX_STEPS; step++) {
    const result = await deps.generate({ system, turns, tools: llmTools() });

    if (result.functionCalls.length) {
      turns.push({ role: 'model', text: result.text || undefined, functionCalls: result.functionCalls });
      for (const call of result.functionCalls) {
        const tool = getTool(call.name);
        if (!tool) {
          turns.push({ role: 'tool', name: call.name, response: { error: 'Unknown tool' } });
          continue;
        }
        if (tool.consequential) {
          const action = await deps.createAction({ uid: input.uid, kind: call.name, payload: call.args });
          proposedActions.push(action);
          turns.push({
            role: 'tool',
            name: call.name,
            response: { proposed: true, actionId: action.id, message: 'Awaiting user approval; not executed.' },
          });
        } else {
          try {
            const response = await deps.runTool(toolCtx, tool, call.args);
            turns.push({ role: 'tool', name: call.name, response });
          } catch (error: unknown) {
            turns.push({ role: 'tool', name: call.name, response: { error: error instanceof Error ? error.message : 'Tool failed' } });
          }
        }
      }
      continue;
    }

    const reply = result.text || 'Done.';
    await deps.saveMessage(input.threadId, { role: 'user', content: input.text });
    await deps.saveMessage(input.threadId, { role: 'assistant', content: reply });
    await extractMemory(input.text, deps, input.uid);
    return { reply, proposedActions };
  }

  return { reply: 'I hit my step limit. Could you narrow that down?', proposedActions };
}
