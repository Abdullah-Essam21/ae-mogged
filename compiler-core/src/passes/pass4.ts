import * as acorn from 'acorn';
import { generate } from 'astring';
import { walk } from 'estree-walker';

function generateUniqueId() {
  return Math.floor(Math.random() * 1000000).toString(16);
}

export function runPass4(xmlData: any) {
  console.log('[Pass 4] Native Composition Timeline Marker Mutation (Dynamic parameter extraction)...');
  
  let converted = 0;
  const compContexts: { comp: any[], duration: string }[] = [];

  // Safely extract the structural time duration metric from the template layout element
  function extractTrueDuration(compArr: any[]): string {
    for (const item of compArr) {
      if (item['duration'] && Array.isArray(item['duration']) && item['duration'].length > 0) {
        return item['duration'][0]['#text'] || "1.0";
      }
      if (item[':@'] && item[':@']['@_duration']) {
        return item[':@']['@_duration'];
      }
    }
    return "1.0"; // ultimate safety fallback
  }

  function traverse(nodes: any[], currentComp?: any[]) {
    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i];
      if (typeof node === 'object' && node !== null) {
        for (const key in node) {
          
          if (key === 'Item' && Array.isArray(node[key])) {
             let isComp = false;
             for (const compProp of node[key]) {
               if (compProp[':@'] && compProp[':@']['@_type'] === 'Comp') {
                 isComp = true;
               }
             }
             if (isComp) {
               currentComp = node[key];
             }
          }

          if (key === 'expression') {
            const exprNodeList = node[key];
            if (Array.isArray(exprNodeList) && exprNodeList.length > 0) {
              const textNode = exprNodeList[0];
              if (textNode && textNode['#text']) {
                let originalCode = textNode['#text'];
                let modified = false;
                
                try {
                  const ast = acorn.parse(originalCode, { ecmaVersion: 2022, sourceType: 'script' }) as any;
                  
                  walk(ast, {
                    enter(astNode: any) {
                      if (astNode.type === 'BinaryExpression' && astNode.operator === '-') {
                         if (
                           astNode.left.type === 'Identifier' && astNode.left.name === 'time' &&
                           astNode.right.type === 'Identifier' && astNode.right.name === 'inPoint'
                         ) {
                             // Mutate AST directly to strip manual calculations
                             astNode.right = { type: 'Literal', value: 0, raw: '0' };
                             modified = true;
                         }
                      }
                    }
                  });
                  
                  if (modified) {
                    textNode['#text'] = generate(ast);
                    converted++;
                    
                    if (currentComp) {
                       const duration = extractTrueDuration(currentComp);
                       compContexts.push({ comp: currentComp, duration });
                    }
                  }
                } catch(e) { }
              }
            }
          } else if (Array.isArray(node[key])) {
            traverse(node[key], currentComp);
          }
        }
      }
    }
  }

  traverse(xmlData);
  
  // Programmatically inject <protectedRegion> mapped uniquely to true timeline parameters
  for (const { comp, duration } of compContexts) {
      let markersNode = comp.find((n: any) => n.Markers);
      if (!markersNode) {
         markersNode = { Markers: [] };
         comp.push(markersNode);
      }
      
      const regionId = generateUniqueId();
      markersNode.Markers.push({
         "Marker": [
            { ":@": { "@_id": regionId, "@_type": "ProtectedRegion" } },
            { "time": [{ "#text": "0" }] },
            { "duration": [{ "#text": duration }] }
         ]
      });
  }

  console.log(`[Pass 4] Safely mapped ${converted} protected regions directly into parent timeline layouts.`);
}
