import fs from "node:fs";
import ts from "typescript";

const source = fs.readFileSync("src/components/Phones/PhonesGalleryV2.astro", "utf8");
const match = source.match(/const glBibleRegister\s*=\s*(\{[\s\S]*?\n    \});/);
if (!match) throw new Error("GL register not found");
const ast = ts.createSourceFile("register.ts", "(" + match[1] + ")", ts.ScriptTarget.Latest, true);
if (ast.parseDiagnostics.length) throw new Error("Invalid GL register syntax");
function literal(node) {
  if (ts.isParenthesizedExpression(node)) return literal(node.expression);
  if (ts.isStringLiteral(node)) return node.text;
  if (node.kind === ts.SyntaxKind.TrueKeyword) return true;
  if (node.kind === ts.SyntaxKind.FalseKeyword) return false;
  if (ts.isArrayLiteralExpression(node)) return node.elements.map(literal);
  if (ts.isObjectLiteralExpression(node)) {
    return Object.fromEntries(node.properties.map((p) => {
      if (!ts.isPropertyAssignment(p) || !(ts.isIdentifier(p.name) || ts.isStringLiteral(p.name))) {
        throw new Error("Unsupported GL register property");
      }
      return [p.name.text, literal(p.initializer)];
    }));
  }
  throw new Error("Unsupported GL register literal");
}
const statement = ast.statements[0];
if (!ts.isExpressionStatement(statement)) throw new Error("Expected GL register literal");
process.stdout.write(JSON.stringify(literal(statement.expression)));
