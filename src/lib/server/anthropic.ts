import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { getVercelOidcToken } from "@vercel/oidc";

/**
 * Two ways to reach Claude, picked by what's configured:
 * - ANTHROPIC_API_KEY: straight to the Anthropic API.
 * - Otherwise Vercel AI Gateway, authenticated by AI_GATEWAY_API_KEY or, on Vercel, by the
 *   project's own OIDC token (no key to manage). Locally, `vercel env pull` provides one.
 * The two use different model IDs for the same model.
 */
const DIRECT_MODEL = "claude-opus-5-5";
const GATEWAY_MODEL = "anthropic/claude-opus-5.5";
const GATEWAY_URL = "https://ai-gateway.vercel.sh";

export interface Claude {
  client: Anthropic;
  model: string;
}

let direct: Anthropic | null = null;

/** Null when nothing is configured, so routes can answer with a clear "not configured". */
export async function getClaude(): Promise<Claude | null> {
  if (process.env.ANTHROPIC_API_KEY) {
    direct ??= new Anthropic({ timeout: 90_000, maxRetries: 1 });
    return { client: direct, model: DIRECT_MODEL };
  }
  let key = process.env.AI_GATEWAY_API_KEY;
  if (!key && (process.env.VERCEL || process.env.VERCEL_OIDC_TOKEN)) {
    // Fetched per request: Vercel rotates the token, and the SDK won't refresh it.
    key = await getVercelOidcToken().catch((e: unknown) => {
      console.error(`[claude] no Vercel OIDC token: ${e instanceof Error ? e.message : "unknown"}`);
      return undefined;
    });
  }
  if (!key) {
    console.error(`[claude] not configured (on Vercel: ${!!process.env.VERCEL})`);
    return null;
  }
  return {
    client: new Anthropic({ apiKey: key, baseURL: GATEWAY_URL, timeout: 90_000, maxRetries: 1 }),
    model: GATEWAY_MODEL,
  };
}

export function describeError(err: unknown): string {
  if (err instanceof Anthropic.AuthenticationError) return "auth";
  if (err instanceof Anthropic.RateLimitError) return "rate_limit";
  if (err instanceof Anthropic.BadRequestError) return "bad_request";
  if (err instanceof Anthropic.APIConnectionError) return "connection";
  // 402: out of credit or budget. 403 from the gateway: free credit needs a card on file.
  if (err instanceof Anthropic.APIError && (err.status === 402 || err.status === 403)) return "no_credits";
  if (err instanceof Anthropic.APIError) return `api_${err.status ?? "unknown"}`;
  return "unknown";
}
