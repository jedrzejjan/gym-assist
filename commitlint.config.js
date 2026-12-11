// PR titles become squash commits: <type>(<scope>): GYM-<n> <ticket name>
const jiraPlugin = require('./scripts/commitlint-jira-plugin');

module.exports = {
  extends: ['@commitlint/config-conventional'],
  plugins: [jiraPlugin],
  // Check every title: commitlint's default skips (Merge..., fixup!, Revert "...") would
  // let a squash commit with no type, scope or Jira key reach main.
  defaultIgnores: false,
  rules: {
    'type-enum': [
      2,
      'always',
      ['feat', 'fix', 'ci', 'build', 'test', 'refactor', 'docs', 'chore', 'perf'],
    ],
    'scope-enum': [
      2,
      'always',
      [
        'log',
        'clients',
        'exercises',
        'recovery',
        'progress',
        'db',
        'import',
        'design',
        'infra',
        'plans',
      ],
    ],
    'scope-empty': [2, 'never'],
    // Ticket names start with a capital letter ("GYM-12 Log set screen").
    'subject-case': [0],
    'subject-jira-key': [2, 'always'],
  },
};
