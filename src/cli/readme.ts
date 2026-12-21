import { Command } from 'commander';
import { publicRepository } from '../github/repositories.js';

export const readmeCommand = new Command('readme')
  .description('Fetch a GitHub repository README and index it into the vector store')
  .argument('<owner>', 'repository owner')
  .argument('<repo>', 'repository name')
  .action(async (owner: string, repo: string) => {
    await publicRepository(owner + '/' + repo);
    const { processContent } = await import('../github/processContent.js');
    const chunks = await processContent(owner, repo);
    console.log(`Processed ${chunks.length} chunks from ${owner}/${repo}:`);
    chunks.forEach((chunk, index) => console.log(`Chunk ${index + 1}:`, chunk.text));
  })
  .showHelpAfterError('Use --help for more information.')
  .addHelpText(
    'after',
    `
        Examples:
            $ postlkd readme octocat Hello-World
            $ postlkd readme nodejs node
        `,
  );
