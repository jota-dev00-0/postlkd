import { Command } from 'commander';
import { processContent } from '../github/processContent.js';

export const readmeCommand = new Command('readme')
  .description('Fetch a GitHub repository README and index it into the vector store')
  .argument('<owner>', 'repository owner')
  .argument('<repo>', 'repository name')
  .action((owner: string, repo: string) => {
    processContent(owner, repo)
      .then((chunks) => {
        console.log(`Processed ${chunks.length} chunks from ${owner}/${repo}:`);
        chunks.forEach((chunk, index) => {
          console.log(`Chunk ${index + 1}:`, chunk.text);
        });
      })
      .catch((error) => {
        console.error('Error processing content:', error);
      });
  })
  .showHelpAfterError('Use --help for more information.')
  .addHelpText(
    'after',
    `
        Examples:
            $ ghdoc readme octocat Hello-World
            $ ghdoc readme nodejs node
        `,
  );
