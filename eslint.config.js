import firebaseRulesPlugin from '@firebase/eslint-plugin-security-rules';

export default [
  {
    ignores: ['dist/**/*', 'node_modules/**/*', 'cloud_vault/**/*'],
  },
  firebaseRulesPlugin.configs['flat/recommended'],
];
