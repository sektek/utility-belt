import { defineConfig } from 'eslint/config';
import sektek from '@sektek/eslint-plugin';

export default defineConfig([
  sektek.configs.typescript,
  {
    files: ['**/*.ts'],
    ignores: ['**/*.spec.ts'],
    rules: {
      'jsdoc/require-jsdoc': [
        'warn',
        {
          publicOnly: { esm: true, cjs: false },
          contexts: [
            ':matches(VariableDeclarator, ExportDefaultDeclaration) > :matches(ArrowFunctionExpression, FunctionExpression)',
            ':matches(MethodDefinition, PropertyDefinition):not([accessibility="private"], [accessibility="protected"], [key.type="PrivateIdentifier"], PropertyDefinition[declare=true][computed=true][key.name="EMITTED_EVENTS"])',
          ],
        },
      ],
    },
  },
]);
