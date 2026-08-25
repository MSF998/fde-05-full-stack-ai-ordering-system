/**
 * AI Recommendation Engine (Stage 3, Option A) — OpenRouter chat completion
 * wrapper. This is the ONLY module that talks to OpenRouter, so the
 * fail-open contract ("never block or error the ordering flow") lives in
 * exactly one place. See docs/stage3-lld.md §5 for the system prompt and
 * docs/stage3-nfr-guardrails.md NFR-12 for the timeout requirement.
 */
import "server-only";

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const TIMEOUT_MS = 6000;

// Documented verbatim in README.md per the Stage 3 rubric requirement —
// keep the two copies in sync if this changes.
export const SYSTEM_PROMPT = `You are SliceMatic's ordering assistant, a single-outlet pizza delivery brand in
New Ashok Nagar, Delhi. Given a customer's past orders (pizza, base, and topping
choices with how often each was ordered), or a note that they have no order
history yet, recommend exactly ONE pizza and ONE topping combination they might
enjoy next. Reply in at most two sentences: name the pizza+topping, then a short,
friendly reason. If the customer has order history, base the suggestion on a
pattern in it (e.g. a topping they favour, or a pizza style similar to what they
usually order) — do not just repeat their most-ordered item verbatim. If they have
no history, suggest a popular or seasonal choice from the menu provided. Only
recommend items that appear in the menu list given to you. Do not mention prices,
GST, or discounts — that is handled elsewhere in the app.

Reply in EXACTLY this format, nothing else:
PIZZA: <pizza name>
TOPPING: <topping name>
REASON: <one or two sentences>`;

export type OrderHistorySummary = {
  pizzaName: string;
  baseName: string;
  toppingNames: string[];
}[];

export type Recommendation = { pizza: string; topping: string; reason: string };

function buildUserMessage(history: OrderHistorySummary, menuNames: { pizzas: string[]; toppings: string[] }): string {
  const menuBlock = `Menu — pizzas: ${menuNames.pizzas.join(", ")}. Toppings: ${menuNames.toppings.join(", ")}.`;

  if (history.length === 0) {
    return `This customer has no order history yet.\n${menuBlock}`;
  }

  const historyLines = history
    .map((o) => `- ${o.pizzaName} on ${o.baseName}${o.toppingNames.length ? ` with ${o.toppingNames.join(", ")}` : ""}`)
    .join("\n");

  return `This customer's past orders:\n${historyLines}\n\n${menuBlock}`;
}

function parseRecommendation(text: string): Recommendation | null {
  const pizzaMatch = /PIZZA:\s*(.+)/i.exec(text);
  const toppingMatch = /TOPPING:\s*(.+)/i.exec(text);
  const reasonMatch = /REASON:\s*([\s\S]+)/i.exec(text);

  if (!pizzaMatch || !toppingMatch || !reasonMatch) return null;

  const pizza = pizzaMatch[1].trim();
  const topping = toppingMatch[1].trim();
  const reason = reasonMatch[1].trim();
  if (!pizza || !topping || !reason) return null;

  return { pizza, topping, reason };
}

/**
 * Returns a recommendation, or null on ANY failure (missing config, network
 * error, timeout, non-2xx response, or a reply that doesn't parse). Never
 * throws — callers (only app/api/recommend/route.ts) can always respond
 * 200 with { recommendation: null } and let the ordering flow continue.
 */
export async function getRecommendation(
  history: OrderHistorySummary,
  menuNames: { pizzas: string[]; toppings: string[] }
): Promise<Recommendation | null> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  const model = process.env.OPENROUTER_MODEL;
  if (!apiKey || !model) {
    console.warn("[openrouter] OPENROUTER_API_KEY or OPENROUTER_MODEL not set — skipping recommendation.");
    return null;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await fetch(OPENROUTER_URL, {
      method: "POST",
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        max_tokens: 200,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: buildUserMessage(history, menuNames) },
        ],
      }),
    });

    if (!response.ok) {
      console.warn(`[openrouter] non-2xx response: ${response.status}`);
      return null;
    }

    const data = (await response.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const content = data.choices?.[0]?.message?.content;
    if (!content) return null;

    return parseRecommendation(content);
  } catch (err) {
    console.warn("[openrouter] request failed or timed out:", err);
    return null;
  } finally {
    clearTimeout(timeout);
  }
}
