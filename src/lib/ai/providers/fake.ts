import type {
  AIProvider,
  ProviderGenerationInput,
  ProviderGenerationOutput,
} from '@/lib/ai/types';

export type FakeProviderHandler = (
  input: ProviderGenerationInput
) => Promise<ProviderGenerationOutput> | ProviderGenerationOutput;

/**
 * Deterministic test double used strictly by automated tests.
 * Never wired as a silent fallback in production routes.
 */
export class FakeProvider implements AIProvider {
  public readonly id = 'fake' as const;
  public readonly model: string;
  private readonly handler: FakeProviderHandler;
  private readonly configured: boolean;
  public callCount = 0;

  constructor(handler: FakeProviderHandler, options?: { model?: string; configured?: boolean }) {
    this.handler = handler;
    this.model = options?.model ?? 'deterministic-fake-v1';
    this.configured = options?.configured ?? true;
  }

  public isConfigured(): boolean {
    return this.configured;
  }

  public async generateStructured(
    input: ProviderGenerationInput
  ): Promise<ProviderGenerationOutput> {
    this.callCount += 1;
    return this.handler(input);
  }
}
