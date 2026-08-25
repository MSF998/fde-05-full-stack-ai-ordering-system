# SliceMatic — Stage 3 Flows

Companion to [stage3-prd.md](stage3-prd.md). Covers the customer ordering flow (with the new AI step), the admin flow, and the two flows that didn't exist in Stage 2: AI recommendation, and live settings edit. Error/fallback branches are called out explicitly per the assignment's "no unhandled exception" bar.

---

## 1. Customer Ordering Flow (end-to-end)

```mermaid
flowchart TD
    A([Customer opens site]) --> B[GET /api/menu\nmenu items + current settings]
    B --> C[Step 1: Name + Phone]
    C -->|invalid| C1[Inline error, re-prompt]
    C1 --> C
    C -->|valid| D[POST /api/recommend\nphone]
    D -->|recommendation returned| E[Show suggestion card]
    D -->|error/timeout/null| F[Skip silently]
    E --> G[Step 2: Build cart]
    F --> G
    G -->|per-line validation fails| G1[Inline error on that row]
    G1 --> G
    G -->|cart total = 0 or > 10| G2[Cart-level error]
    G2 --> G
    G -->|valid| H[Step 3: Review bill\nclient-computed preview]
    H --> I[Step 4: Payment mode]
    I -->|invalid mode| I1[Inline error, re-prompt]
    I1 --> I
    I -->|valid| J[POST /api/orders\nfull payload]
    J -->|server validation fails| J1[Show specific error,\nreturn to Step 2 or 4]
    J1 --> G
    J -->|server recomputes bill,\ninserts orders + order_line_items| K[Step 5: Confirmation\norder id + payment message]
    J -->|DB write fails| J2[Show 'order may not be saved' error,\ndo not crash]
    K --> L([Done])
```

**Key differences from the Stage 2 Gradio flow:** an AI recommendation step is inserted between intake and cart-building (fail-open, never blocks); the bill shown during Step 3 is a client-side preview, but Step 4→5's submission always goes through server-side recomputation — the client preview is UX only, never authoritative.

## 2. Server-Side Order Submission (detail)

```mermaid
sequenceDiagram
    participant C as Client (browser)
    participant A as /api/orders (Next.js route)
    participant S as Supabase (service-role)

    C->>A: POST { name, phone, lines[], payment_mode }
    A->>S: SELECT settings (discount_threshold, gst_rate, ...)
    A->>S: SELECT menu_items (validate ids + current prices)
    A->>A: validate name/phone/qty/payment (ported from core.pizzaflow_core)
    alt validation fails
        A-->>C: 400 { error: "<specific message>" }
    else validation passes
        A->>A: compute_line() + compute_cart_bill() per line, using DB prices + live settings
        A->>S: INSERT orders (1 row)
        A->>S: INSERT order_line_items (N rows)
        alt DB insert fails
            A-->>C: 200 { order: null, error: "order not saved, try again" }
        else insert succeeds
            A-->>C: 200 { order_id, bill }
        end
    end
```

Prices are re-read from `menu_items` server-side rather than trusted from the client cart payload — a customer's browser only ever sends *which* items and quantities, never prices.

## 3. AI Recommendation Flow

```mermaid
flowchart TD
    A[POST /api/recommend phone] --> B{Past orders\nfor this phone?}
    B -->|yes| C[Build prompt: order history\nsummarised as pizza/base/topping + frequency]
    B -->|no| D[Build prompt: no history,\nask for a popular/seasonal pick]
    C --> E[Call OpenRouter chat completion\nwith timeout]
    D --> E
    E -->|success, well-formed response| F[Return { recommendation: { pizza, topping, reason } }]
    E -->|timeout / error / malformed| G[Return { recommendation: null }]
    F --> H[UI shows suggestion card]
    G --> I[UI shows nothing, proceeds to Step 2]
```

## 4. Admin Flow

```mermaid
flowchart TD
    A([Admin visits /admin]) --> B{Supabase session\nexists?}
    B -->|no| C[Redirect to /admin/login]
    C --> D[Supabase Auth email+password sign-in]
    D -->|success| E{email in\nadmins table?}
    D -->|failure| C
    E -->|no| F[Access denied screen\nnot a redeploy-worthy state, just a message]
    E -->|yes| G[Admin dashboard]
    B -->|yes, but not in admins table| F
    B -->|yes, and in admins table| G
    G --> H[Filter orders by date / payment mode]
    G --> I[View revenue / top pizza / busiest hour]
    G --> J[Export CSV]
    G --> K[Edit settings: discount_threshold, gst_rate, ...]
    K -->|value out of allowed range| K1[Inline validation error, no write]
    K -->|valid| K2[UPDATE settings row\ntakes effect on next customer order, no redeploy]
```

## 5. Live Settings Edit → Effect Propagation

This is the flow the grader specifically demos ("change the discount threshold from 5 to 3 and show the result"):

```mermaid
sequenceDiagram
    participant Admin
    participant D as Admin dashboard
    participant S as Supabase settings table
    participant Cust as New customer order
    participant A as /api/orders

    Admin->>D: Set discount_threshold = 3
    D->>S: UPDATE settings SET value='3' WHERE key='discount_threshold'
    Note over S: No cache, no deploy — row is live immediately
    Cust->>A: POST order, 3 pizzas
    A->>S: SELECT settings (fresh read, gets '3')
    A->>A: 3 >= 3 → discount applied
    A-->>Cust: bill shows 10% discount line
```
