export default {
  extends: ['stylelint-config-standard'],
  rules: {
    'at-rule-no-unknown': [
      true,
      {
        ignoreAtRules: [
          'theme',
          'source',
          'reference',
          'apply',
          'tailwind',
          'variant',
          'custom-variant',
          'config',
          'plugin',
        ],
      },
    ],
    'at-rule-prelude-no-invalid': [
      true,
      {
        ignoreAtRules: [
          'theme',
          'source',
          'reference',
          'apply',
          'tailwind',
          'variant',
          'custom-variant',
          'config',
          'plugin',
        ],
      },
    ],
    'function-no-unknown': [
      true,
      { ignoreFunctions: ['--alpha', '--spacing', 'theme', 'source'] },
    ],
    'import-notation': 'string',
    'media-feature-range-notation': 'prefix',
    'lightness-notation': 'number',
    'hue-degree-notation': 'number',
    'number-max-precision': 6,
    'value-keyword-case': [
      'lower',
      {
        ignoreProperties: ['font-family', '--cp-font-sans', '--cp-font-mono'],
        ignoreKeywords: ['currentColor', 'optimizeLegibility'],
      },
    ],
    // Prettier owns whitespace; retain semantic token groupings.
    'declaration-empty-line-before': null,
    'custom-property-empty-line-before': null,
    'rule-empty-line-before': null,
    'at-rule-empty-line-before': null,
    // Owned components deliberately group base, state, and responsive selectors.
    'no-descending-specificity': null,
  },
}
