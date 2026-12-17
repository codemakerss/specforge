import path from 'node:path';
import { input } from '@inquirer/prompts';
import pc from 'picocolors';
import {
  ProjectConfigSchema,
  SpecForgeAgent,
  loadProjectConfig,
  type ProviderName,
} from '@specforge/core';

export interface ChatCommandOptions {
  dir?: string;
  provider?: ProviderName;
  model?: string;
  demo?: boolean;
}

export async function runChatCommand(options: ChatCommandOptions): Promise<void> {
  const projectDir = path.resolve(process.cwd(), options.dir ?? '.');
  let baseConfig;
  try {
    baseConfig = await loadProjectConfig(projectDir);
  } catch {
    baseConfig = ProjectConfigSchema.parse({
      projectName: path.basename(projectDir) || 'SpecForge',
      llm: {
        provider: options.provider ?? 'mock',
        model: options.model ?? 'specforge-demo-v1',
      },
    });
  }

  const config = {
    ...baseConfig,
    llm: {
      ...baseConfig.llm,
      provider: options.provider ?? baseConfig.llm.provider,
      model: options.model ?? baseConfig.llm.model,
    },
  };

  const agent = new SpecForgeAgent({ projectDir, config });
  if (options.demo) {
    await agent.reset({ loadDemo: true });
  } else {
    await agent.init();
  }

  console.log(
    pc.bold(pc.cyan(`\n✦ SpecForge Q&A Agent — ${config.projectName}`)) +
      pc.dim(` (${config.llm.provider}/${config.llm.model})`),
  );
  console.log(pc.dim('Type your product idea, customer quotes, Q&A answers, or "exit" to quit.\n'));

  const welcome = agent.getMessages().at(-1);
  if (welcome) {
    console.log(pc.blue('Agent: ') + welcome.content);
    if (welcome.suggestedReplies?.length) {
      console.log(
        pc.dim(
          'Suggestions: ' +
            welcome.suggestedReplies.map((r, i) => `[${i + 1}] ${r.label}`).join('  '),
        ),
      );
    }
  }

  while (true) {
    const userText = (
      await input({
        message: pc.green('You:'),
      })
    ).trim();

    if (!userText) continue;
    if (userText.toLowerCase() === 'exit' || userText.toLowerCase() === 'quit') {
      console.log(pc.dim('Session saved to .specforge/state.json. Goodbye!'));
      break;
    }

    // Allow numeric shortcut for suggested replies (e.g. "1", "2")
    const lastReplies = agent.getMessages().at(-1)?.suggestedReplies ?? [];
    const numChoice = Number(userText);
    const resolvedInput =
      Number.isInteger(numChoice) && numChoice >= 1 && numChoice <= lastReplies.length
        ? lastReplies[numChoice - 1]!.prompt
        : userText;

    const turn = await agent.chat(resolvedInput);

    if (turn.message.toolCalls?.length) {
      for (const tc of turn.message.toolCalls) {
        console.log(pc.dim(`  ⚙ ${tc.toolName}: ${tc.summary}`));
      }
    }

    console.log(`\n${pc.blue('Agent:')} ${turn.message.content}\n`);

    if (turn.message.suggestedReplies?.length) {
      console.log(
        pc.dim(
          'Suggestions: ' +
            turn.message.suggestedReplies.map((r, i) => `[${i + 1}] ${r.label}`).join('  '),
        ),
      );
    }
  }
}
