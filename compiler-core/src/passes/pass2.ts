import * as acorn from 'acorn';
import { generate } from 'astring';
import { walk } from 'estree-walker';

function generateUniqueId() {
  return Math.floor(Math.random() * 1000000).toString(16);
}

// Deep clones a node and randomizes strictly required structural IDs
function cloneAndSanitizeLayer(templateLayer: any): any {
  const cloned = JSON.parse(JSON.stringify(templateLayer));

  function recursiveSanitize(nodes: any[]) {
    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i];
      if (typeof node === 'object' && node !== null) {
        for (const key in node) {
          if (key === ':@') {
            if (node[':@']['@_id']) node[':@']['@_id'] = generateUniqueId();
            if (node[':@']['@_name']) node[':@']['@_name'] = '_opt_controller';
          } else if (key === 'name') {
            if (Array.isArray(node[key]) && node[key].length > 0 && node[key][0]['#text']) {
              node[key][0]['#text'] = '_opt_controller';
            }
          } else if (key === 'Effects' || key === 'Masks') {
            node[key] = []; // Clear existing effects/masks
          } else if (key === 'bdata') {
            node[key] = Buffer.from(generateUniqueId()).toString('hex');
          } else if (Array.isArray(node[key])) {
            recursiveSanitize(node[key]);
          }
        }
      }
    }
  }

  recursiveSanitize([cloned]);
  return cloned;
}

export function runPass2(xmlData: any) {
  console.log('[Pass 2] Compliant Effect Parametric Synthesis & Null Layer Injection...');
  
  const expressionMap = new Map<string, { nodes: any[], ast: any }>();
  let templateLayerReference: any = null;
  
  function hasScopeDependentKeywords(ast: any): boolean {
    let hasDependency = false;
    walk(ast, {
      enter(node: any) {
        if (node.type === 'Identifier') {
          if (['thisLayer', 'thisProperty', 'index'].includes(node.name)) {
            hasDependency = true;
          }
        } else if (node.type === 'ThisExpression') {
          hasDependency = true;
        }
      }
    });
    return hasDependency;
  }
  
  function scanExpressions(nodes: any[]) {
    for (const node of nodes) {
      if (typeof node === 'object' && node !== null) {
        for (const key in node) {
          if (key === 'Layer' && Array.isArray(node[key]) && node[key].length > 0) {
            // Capture a valid layer to act as our structural deep-clone template
            if (!templateLayerReference) {
              templateLayerReference = node[key][0];
            }
          }

          if (key === 'expression') {
            const exprNodeList = node[key];
            if (Array.isArray(exprNodeList) && exprNodeList.length > 0) {
              const textNode = exprNodeList[0];
              if (textNode && textNode['#text']) {
                const originalCode = textNode['#text'];
                try {
                  const ast = acorn.parse(originalCode, { ecmaVersion: 2022, sourceType: 'script' });
                  if (!hasScopeDependentKeywords(ast)) {
                     const hashed = originalCode.trim();
                     if (!expressionMap.has(hashed)) {
                       expressionMap.set(hashed, { nodes: [], ast });
                     }
                     expressionMap.get(hashed)!.nodes.push(textNode);
                  }
                } catch(e) { }
              }
            }
          } else if (Array.isArray(node[key])) {
            scanExpressions(node[key]);
          }
        }
      }
    }
  }
  
  scanExpressions(xmlData);
  
  let duplicatesFound = 0;
  const effectsToInject: any[] = [];

  for (const [code, data] of expressionMap.entries()) {
    if (data.nodes.length > 1) {
       duplicatesFound++;
       const effectName = `Calculated_Var_${duplicatesFound}`;
       const effectId = generateUniqueId();
       
       // Explicitly build out the nested underlying stream children mapping Adobe's multi-tiered hierarchy
       effectsToInject.push({
         "Effect": [
           { ":@": { "@_matchName": "ADBE Slider Control", "@_name": effectName, "@_id": effectId } },
           { 
             "Properties": [
               {
                 "Property": [
                   { ":@": { "@_matchName": "ADBE Slider Control-0001", "@_name": "Slider", "@_id": generateUniqueId() } },
                   { "expression": [{ "#text": generate(data.ast) }] }
                 ]
               }
             ] 
           }
         ]
       });

       const ptr = `thisComp.layer("_opt_controller").effect("${effectName}")("Slider")`;
       for (const textNode of data.nodes) {
         textNode['#text'] = ptr;
       }
    }
  }
  
  if (duplicatesFound > 0 && templateLayerReference) {
    console.log(`[Pass 2] Extracted ${duplicatesFound} duplicated heavy calculations. Synthesizing compliant parametric structures.`);
    
    let injected = false;
    function injectNullController(nodes: any[]) {
      if (injected) return;
      for (const node of nodes) {
        if (typeof node === 'object' && node !== null) {
          for (const key in node) {
            if (key === 'Layer') {
              const layerNodes = node[key];
              if (Array.isArray(layerNodes) && layerNodes.length > 0) {
                const syntheticLayer = cloneAndSanitizeLayer(templateLayerReference);
                
                // Navigate into the valid 'Layer' layout element structure
                const layerContentProps = syntheticLayer['Layer'];
                let effectsFound = false;
                if (Array.isArray(layerContentProps)) {
                  for (let i = 0; i < layerContentProps.length; i++) {
                     const prop = layerContentProps[i];
                     if (typeof prop === 'object' && prop !== null && prop['Effects']) {
                        prop['Effects'] = effectsToInject;
                        effectsFound = true;
                     }
                  }
                  if (!effectsFound) {
                     layerContentProps.push({ "Effects": effectsToInject });
                  }
                }

                layerNodes.unshift(syntheticLayer);
                injected = true;
                return;
              }
            } else if (Array.isArray(node[key])) {
              injectNullController(node[key]);
            }
          }
        }
      }
    }
    
    injectNullController(xmlData);
  }
}
