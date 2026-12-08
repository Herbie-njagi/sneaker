import firebaseRulesPlugin from '@firebase/eslint-plugin-security-rules';

export default [
  {
    ignores: ['dist/**/*', 'node_modules/**/*', 'Sneaker Store Website-project/**/*'],
  },
  firebaseRulesPlugin.configs['flat/recommended'],
];
