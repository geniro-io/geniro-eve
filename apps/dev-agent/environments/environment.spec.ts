import { afterEach, describe, expect, it } from 'vitest';

import { environment as dev } from './environment.dev';
import { environment as prod } from './environment.prod';
import {
  environment,
  getInstanceFingerprint,
  setInstanceFingerprint,
} from './index';

describe('environments', () => {
  describe('environment.prod', () => {
    it('exposes the LiteLLM + manager defaults', () => {
      const env = prod();

      expect(env.litellmBaseUrl).toBe('http://localhost:14000/v1');
      expect(env.litellmApiKey).toBe('master');
      expect(env.managerModel).toBe('claude-opus-4-8');
      expect(env.managerModelContextWindow).toBe(1_000_000);
    });

    it('reads overrides from the environment', () => {
      const previous = process.env.MANAGER_MODEL;
      process.env.MANAGER_MODEL = 'claude-haiku-4-5';

      try {
        expect(prod().managerModel).toBe('claude-haiku-4-5');
      } finally {
        if (previous === undefined) {
          delete process.env.MANAGER_MODEL;
        } else {
          process.env.MANAGER_MODEL = previous;
        }
      }
    });
  });

  describe('environment.dev', () => {
    it('inherits the prod config and adds a dev log level', () => {
      const env = dev();

      expect(env.litellmBaseUrl).toBe('http://localhost:14000/v1');
      expect(env.managerModel).toBe('claude-opus-4-8');
      expect(env.logLevel).toBe('debug');
    });
  });

  describe('instance fingerprint', () => {
    afterEach(() => {
      setInstanceFingerprint(undefined);
    });

    it('defaults to the resolved environment name', () => {
      setInstanceFingerprint(undefined);

      expect(getInstanceFingerprint()).toBe(environment.env);
    });

    it('honors an override until cleared', () => {
      setInstanceFingerprint('worker-7');
      expect(getInstanceFingerprint()).toBe('worker-7');

      setInstanceFingerprint(undefined);
      expect(getInstanceFingerprint()).toBe(environment.env);
    });
  });
});
