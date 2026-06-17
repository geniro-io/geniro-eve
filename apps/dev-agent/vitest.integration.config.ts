import { defineProject, mergeConfig } from 'vitest/config';

import { defineBaseConfig } from '../../vitest.base';
import pkg from './package.json';

export default mergeConfig(
  defineBaseConfig(),
  defineProject({
    test: {
      name: `${pkg.name}/integration`,
      disableConsoleIntercept: true,
      include: ['agent/**/*.int.ts', 'environments/**/*.int.ts'],
      projects: undefined,
      fileParallelism: true,
      maxWorkers: process.env.CI ? 3 : 5,
      hookTimeout: 30_000,
      sequence: { groupOrder: 1 },
    },
  }),
);
