export function runPass3(xmlData: any) {
  console.log('[Pass 3] Granular Dependency Pruning Optimization...');
  
  function getLayerName(layerContent: any[]): string {
    for (const item of layerContent) {
      if (item[':@'] && item[':@']['@_name']) {
        return item[':@']['@_name'];
      }
      if (item['name'] && Array.isArray(item['name']) && item['name'][0]['#text']) {
        return item['name'][0]['#text'];
      }
    }
    return `Unknown_${Math.random()}`;
  }

  function checkDisabled(layerContent: any[]): boolean {
    for (const item of layerContent) {
      for (const lKey in item) {
        if (lKey === 'enabled' || lKey === 'tdnd') {
          const val = item[lKey];
          if (val === '0' || val === 'false' || 
              (Array.isArray(val) && val.length > 0 && val[0]['#text'] === '0')) {
             return true;
          }
        }
      }
    }
    return false;
  }

  let prunedCount = 0;
  const globalCompLocks = new Set<string>();
  let hasDynamicCompTarget = false;

  // Global Structural Mapping: Scan all expressions for cross-composition numeric layer indices
  function scanGlobalDependencies(nodes: any[]) {
    for (const node of nodes) {
      if (typeof node === 'object' && node !== null) {
        for (const key in node) {
          if (key === 'expression' && Array.isArray(node[key])) {
            const textNode = node[key][0];
            if (textNode && textNode['#text']) {
              const code = textNode['#text'];
              
              // Catch all invocations comp(...).layer(...)
              const regex = /comp\(([^)]+)\)\.layer\(\s*([^)]+)\s*\)/g;
              let match;
              while ((match = regex.exec(code)) !== null) {
                const compArg = match[1].trim();
                const layerArg = match[2].trim();
                
                // If the target relies on numerical position tracking patterns
                if (!isNaN(Number(layerArg)) || layerArg.includes('index')) {
                   
                   // Differentiate static string lookups from dynamic concatenation bindings
                   if (compArg.startsWith('"') && compArg.endsWith('"') && !compArg.slice(1, -1).includes('"')) {
                      globalCompLocks.add(compArg.slice(1, -1));
                   } else if (compArg.startsWith("'") && compArg.endsWith("'") && !compArg.slice(1, -1).includes("'")) {
                      globalCompLocks.add(compArg.slice(1, -1));
                   } else {
                      // Unresolved dynamic composition linkage: lock entire layout network globally
                      hasDynamicCompTarget = true;
                   }
                }
              }
            }
          } else if (Array.isArray(node[key])) {
            scanGlobalDependencies(node[key]);
          }
        }
      }
    }
  }
  
  scanGlobalDependencies(xmlData);

  // 1. Build Adjacency List per Composition Context
  function processCompLayers(layerNodes: any[]) {
    const graph: Record<string, string[]> = {};
    const layerNames: string[] = [];
    const indexToName: Record<number, string> = {};
    let maxLockedIndex = 0; // Granular Layer-Index Pruning Segregation

    for (let j = 0; j < layerNodes.length; j++) {
      const layerContent = Array.isArray(layerNodes[j]) ? layerNodes[j] : [layerNodes[j]];
      const layerName = getLayerName(layerContent);
      layerNames.push(layerName);
      
      const trueIndex = j + 1;
      indexToName[trueIndex] = layerName;
      if (!graph[layerName]) graph[layerName] = [];
    }

    for (let j = 0; j < layerNodes.length; j++) {
      const layerContent = Array.isArray(layerNodes[j]) ? layerNodes[j] : [layerNodes[j]];
      const layerName = layerNames[j];
      const trueIndex = j + 1;

      for (const item of layerContent) {
        if (item['parent'] && Array.isArray(item['parent']) && item['parent'].length > 0) {
           const parentIndexStr = item['parent'][0]['#text'];
           if (parentIndexStr) {
             const parentIdx = parseInt(parentIndexStr, 10);
             if (indexToName[parentIdx]) {
               graph[indexToName[parentIdx]].push(layerName);
               maxLockedIndex = Math.max(maxLockedIndex, Math.max(trueIndex, parentIdx));
             }
           }
        }
      }

      function scanForRefs(innerNodes: any[]) {
        for (const inner of innerNodes) {
          if (typeof inner === 'object' && inner !== null) {
            for (const innerKey in inner) {
              if (innerKey === 'expression' && Array.isArray(inner[innerKey])) {
                const textNode = inner[innerKey][0];
                if (textNode && textNode['#text']) {
                  const code = textNode['#text'];
                  
                  const namedRegex = /layer\(['"]([^'"]+)['"]\)/g;
                  let match;
                  while ((match = namedRegex.exec(code)) !== null) {
                    const targetLayer = match[1];
                    if (!graph[targetLayer]) graph[targetLayer] = [];
                    graph[targetLayer].push(layerName);
                  }

                  const numericRegex = /layer\(([^'"]+?)\)/g;
                  while ((match = numericRegex.exec(code)) !== null) {
                     const lookupArg = match[1].trim();
                     const parsedInt = Number(lookupArg);
                     if (!isNaN(parsedInt)) {
                        // Numeric reference targets specific position
                        maxLockedIndex = Math.max(maxLockedIndex, Math.max(trueIndex, parsedInt));
                     } else if (lookupArg.includes('index')) {
                        // Relative reference ties directly to position
                        maxLockedIndex = Math.max(maxLockedIndex, trueIndex);
                     }
                  }
                }
              } else if (Array.isArray(inner[innerKey])) {
                scanForRefs(inner[innerKey]);
              }
            }
          }
        }
      }
      scanForRefs(layerContent);
    }

    return { graph, maxLockedIndex, layerNames };
  }

  function immutableFilterPrune(nodes: any[], currentCompName: string | null = null) {
    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i];
      if (typeof node === 'object' && node !== null) {
        for (const key in node) {
          let nextCompName = currentCompName;
          
          if (key === 'Item' && Array.isArray(node[key])) {
             let isComp = false;
             let tempName = null;
             for (const compProp of node[key]) {
               if (compProp[':@']) {
                 if (compProp[':@']['@_type'] === 'Comp') isComp = true;
                 if (compProp[':@']['@_name']) tempName = compProp[':@']['@_name'];
               }
               if (compProp['name'] && Array.isArray(compProp['name']) && compProp['name'][0]['#text']) {
                 tempName = compProp['name'][0]['#text'];
               }
             }
             if (isComp && tempName) {
                nextCompName = tempName;
             }
          }

          if (key === 'Layer') {
            const layerNodes = node[key];
            if (Array.isArray(layerNodes)) {
              
              const { graph, maxLockedIndex, layerNames } = processCompLayers(layerNodes);
              const isGloballyLocked = hasDynamicCompTarget || (currentCompName ? globalCompLocks.has(currentCompName) : false);

              node[key] = layerNodes.filter((layerWrapper: any, j: number) => {
                // If the entire comp is locked due to external index references, preserve all layers
                if (isGloballyLocked) return true;

                const trueIndex = j + 1;
                
                // Granular isolation: Only lock layers up to the highest positional dependency index
                if (trueIndex <= maxLockedIndex) return true;

                const layerContent = Array.isArray(layerWrapper) ? layerWrapper : [layerWrapper];
                const layerName = layerNames[j];
                const isDisabled = checkDisabled(layerContent);
                const incomingEdges = graph[layerName] || [];

                if (isDisabled && incomingEdges.length === 0) {
                  prunedCount++;
                  return false;
                }
                return true;
              });
            }
          } else if (Array.isArray(node[key])) {
            immutableFilterPrune(node[key], nextCompName);
          }
        }
      }
    }
  }

  immutableFilterPrune(xmlData);
  console.log(`[Pass 3] Granular filtering isolated protected indices. Safely pruned ${prunedCount} detached nodes.`);
}
