import { readFileSync, writeFileSync } from 'fs';
import { XMLParser, XMLBuilder } from 'fast-xml-parser';

export class AepxManager {
  private xmlData: any;
  private parser: XMLParser;
  private builder: XMLBuilder;

  constructor() {
    this.parser = new XMLParser({
      ignoreAttributes: false,
      allowBooleanAttributes: true,
      parseAttributeValue: false,
      parseTagValue: false,
      cdataPropName: '__cdata',
      preserveOrder: true,
      trimValues: false,
      processEntities: false
    });
    // Enforce absolute schema settings to preserve empty nodes and exact structures
    this.builder = new XMLBuilder({
      ignoreAttributes: false,
      format: true,
      cdataPropName: '__cdata',
      preserveOrder: true,
      suppressEmptyNode: false,
      processEntities: false
    });
  }

  load(filePath: string) {
    console.log(`[AEPX] Loading file: ${filePath}`);
    const rawXml = readFileSync(filePath, 'utf8');
    this.xmlData = this.parser.parse(rawXml);
  }

  save(filePath: string) {
    console.log(`[AEPX] Saving optimized file: ${filePath}`);
    const outputXml = this.builder.build(this.xmlData);
    // Ensure XML declaration is preserved if it was stripped
    const finalOutput = outputXml.startsWith('<?xml') ? outputXml : `<?xml version="1.0" encoding="UTF-8"?>\n${outputXml}`;
    writeFileSync(filePath, finalOutput, 'utf8');
  }

  getData() {
    return this.xmlData;
  }
}
