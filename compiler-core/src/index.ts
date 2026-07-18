import { Command } from 'commander';
import { CompilerPipeline } from './compiler';
import * as path from 'path';
import * as fs from 'fs';

const program = new Command();

program
  .name('ae-compiler-engine')
  .description('After Effects Expression & Project Structure Compiler Sidecar')
  .version('1.0.0');

program
  .requiredOption('-i, --input <path>', 'Input .aepx file path')
  .requiredOption('-o, --output <path>', 'Output optimized .aepx file path')
  .option('-p, --passes <passes>', 'Comma separated list of passes to run (e.g. 1,2,3,4)', '1,2,3,4')
  .action((options) => {
    const inputPath = path.resolve(options.input);
    const outputPath = path.resolve(options.output);
    
    // Quick validation
    if (!fs.existsSync(inputPath)) {
      console.error(`Error: Input file not found at ${inputPath}`);
      process.exit(1);
    }

    const passes = options.passes.split(',').map(Number);
    console.log(`Starting After Effects Compiler Pipeline...`);
    console.log(`Input: ${inputPath}`);
    console.log(`Output: ${outputPath}`);
    console.log(`Passes: ${passes.join(', ')}`);

    const pipeline = new CompilerPipeline();
    pipeline.run(inputPath, outputPath, passes);
  });

program.parse(process.argv);
