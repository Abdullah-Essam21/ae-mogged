import { AepxManager } from './aepx-manager';
import { runPass1 } from './passes/pass1';
import { runPass2 } from './passes/pass2';
import { runPass3 } from './passes/pass3';
import { runPass4 } from './passes/pass4';

export class CompilerPipeline {
  private manager: AepxManager;

  constructor() {
    this.manager = new AepxManager();
  }
  
  // Recursively recalculates explicitly declared string byte-lengths inside native schema tags
  // to prevent After Effects from flagging the file as corrupted.
  private recalculateStringLengths(nodes: any[]) {
    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i];
      if (typeof node === 'object' && node !== null) {
        for (const key in node) {
          // In AEPX, if there's a length attribute (e.g., bdata length="..."), update it.
          // Because fast-xml-parser is configured without ignoreAttributes (or using specific settings),
          // we look for length properties associated with text blocks.
          if (key === ':@' && node[':@'] && node[':@']['@_length'] !== undefined) {
            // Find the child that has the text
            const textChild = nodes.find(n => n && n['#text']);
            if (textChild) {
              const textLen = Buffer.byteLength(textChild['#text'], 'utf8');
              node[':@']['@_length'] = textLen.toString();
            }
          } else if (Array.isArray(node[key])) {
            this.recalculateStringLengths(node[key]);
          }
        }
      }
    }
  }

  public run(inputPath: string, outputPath: string, passes: number[]) {
    try {
      this.manager.load(inputPath);
      const data = this.manager.getData();

      if (passes.includes(1)) runPass1(data);
      if (passes.includes(2)) runPass2(data);
      if (passes.includes(3)) runPass3(data);
      if (passes.includes(4)) runPass4(data);
      
      console.log('Recalculating strict XML length attributes...');
      this.recalculateStringLengths(data);

      this.manager.save(outputPath);
      console.log('Optimization Complete!');
    } catch (error) {
      console.error(`Compiler Pipeline Error:`, error);
      process.exit(1);
    }
  }
}
