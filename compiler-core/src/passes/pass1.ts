import * as acorn from 'acorn';
import { generate } from 'astring';
import { walk } from 'estree-walker';

export function applyStaticGating(expression: string, isTextSource: boolean = false): string {
  if (!expression || expression.includes('var triggerUpdate = false;')) {
    return expression;
  }

  try {
    const ast = acorn.parse(expression, { ecmaVersion: 2022, sourceType: 'script' }) as any;
    
    // Shield scope: Direct AST statement conversion for strict sequential execution
    if (ast.body.length > 0) {
      const lastStmt = ast.body[ast.body.length - 1];
      
      if (lastStmt.type === 'VariableDeclaration') {
        const lastDecl = lastStmt.declarations[lastStmt.declarations.length - 1];
        if (lastDecl && lastDecl.id) {
          
          let replacementBody: any[] = [];
          if (lastDecl.id.type === 'Identifier') {
             replacementBody = [
                lastStmt,
                { type: 'ReturnStatement', argument: { type: 'Identifier', name: lastDecl.id.name } }
             ];
          } else {
             // True Vector Mapping Preservation: Do not mathematically reconstruct destructuring.
             // Dynamically return a clean identifier pointing directly to the calculated expression value block.
             const cleanIdentifier = { type: 'Identifier', name: '_ae_opt_val' };
             const initExpr = lastDecl.init;
             lastDecl.init = cleanIdentifier; 
             
             replacementBody = [
                {
                   type: 'VariableDeclaration',
                   kind: 'const',
                   declarations: [{
                      type: 'VariableDeclarator',
                      id: cleanIdentifier,
                      init: initExpr
                   }]
                },
                lastStmt,
                { type: 'ReturnStatement', argument: cleanIdentifier }
             ];
          }

          // Flat Array Mutation: Use splice to inject mutations flatly without arbitrary block boundaries
          ast.body.splice(ast.body.length - 1, 1, ...replacementBody);
        }
      } else if (lastStmt.type === 'ExpressionStatement') {
        if (lastStmt.expression.type === 'AssignmentExpression' && lastStmt.expression.left.type === 'Identifier') {
          const varName = lastStmt.expression.left.name;
          let declared = false;
          
          walk(ast, {
            enter(node: any) {
              if (node.type === 'VariableDeclarator') {
                if (node.id.type === 'Identifier' && node.id.name === varName) declared = true;
                if (node.id.type === 'ArrayPattern') {
                  node.id.elements.forEach((e: any) => { if (e && e.type === 'Identifier' && e.name === varName) declared = true; });
                }
                if (node.id.type === 'ObjectPattern') {
                  node.id.properties.forEach((p: any) => { if (p && p.value && p.value.type === 'Identifier' && p.value.name === varName) declared = true; });
                }
              }
            }
          });

          if (!declared) {
            // Strict Local Assignment Declarations: Prevent implicit global assignment leaks
            let initNode = lastStmt.expression.right;
            if (lastStmt.expression.operator !== '=') {
              // Compound Assignment Normalization Engine
              initNode = {
                type: 'BinaryExpression',
                operator: lastStmt.expression.operator.slice(0, -1),
                left: { type: 'Identifier', name: 'value' },
                right: lastStmt.expression.right
              };
            }

            const replacementBody = [
              {
                type: 'VariableDeclaration',
                kind: 'let',
                declarations: [{
                  type: 'VariableDeclarator',
                  id: lastStmt.expression.left,
                  init: initNode
                }]
              },
              {
                type: 'ReturnStatement',
                argument: lastStmt.expression.left
              }
            ];
            ast.body.splice(ast.body.length - 1, 1, ...replacementBody);
          } else {
            // It is explicitly declared locally, so preserve as inline execution return
            ast.body[ast.body.length - 1] = {
              type: 'ReturnStatement',
              argument: lastStmt.expression
            };
          }
        } else {
          // Evaluate natively inside its natural sequence timeline
          ast.body[ast.body.length - 1] = {
            type: 'ReturnStatement',
            argument: lastStmt.expression
          };
        }
      }
    }

    // Create the wrapper AST with an IIFE to perfectly preserve original closures and scope
    const wrapperStr = `
      var triggerUpdate = false;
      if (time > 1.0 && time < thisComp.duration - 1.0 && !triggerUpdate) {
        ${isTextSource ? 'value.toString();' : 'value;'}
      } else {
        return (function() {
          /* INJECT */
        })();
      }
    `;
    const wrapperAst = acorn.parse(wrapperStr, { ecmaVersion: 2022, sourceType: 'script' }) as any;
    
    const ifStatement = wrapperAst.body[1];
    const elseBlock = ifStatement.alternate;
    const returnStmt = elseBlock.body[0];
    const iife = returnStmt.argument;
    const iifeBody = iife.callee.body;
    
    // Inject original body into IIFE closure
    iifeBody.body = ast.body;
    
    return generate(wrapperAst);
  } catch (error) {
    console.warn(`[Pass 1] Warning: Failed to parse expression AST. Skipping optimization.`);
    return expression;
  }
}

export function runPass1(xmlData: any) {
  console.log('[Pass 1] Safe Multi-Line AST Statement Lowering...');
  let expressionsOptimized = 0;

  function traverse(nodes: any[], parentNodeName: string = '') {
    for (const node of nodes) {
      if (typeof node === 'object' && node !== null) {
        for (const key in node) {
          if (key === 'expression') {
            const exprNodeList = node[key];
            if (Array.isArray(exprNodeList) && exprNodeList.length > 0) {
              const textNode = exprNodeList[0];
              if (textNode && textNode['#text']) {
                const originalCode = textNode['#text'];
                const isTextSource = parentNodeName.includes('Text') || parentNodeName.includes('Source');
                const newCode = applyStaticGating(originalCode, isTextSource);
                if (newCode !== originalCode) {
                  textNode['#text'] = newCode;
                  expressionsOptimized++;
                }
              }
            }
          } else if (Array.isArray(node[key])) {
            traverse(node[key], key);
          }
        }
      }
    }
  }

  traverse(xmlData);
  console.log(`[Pass 1] Safely gated ${expressionsOptimized} expressions via destructive replacement.`);
}
