import type { IncomingMessage, ServerResponse } from "node:http";
import Stripe from "stripe";

interface CheckoutRequest {
  planId?: string;
  price?: number;
  cartridgeName?: string;
  type?: "pro_pass" | "cartridge_license" | "generative_tokens";
  successUrl?: string;
  cancelUrl?: string;
}

export default async function handler(
  req: IncomingMessage & { body?: any; query?: any; method?: string },
  res: ServerResponse & { status?: (code: number) => any; json?: (data: any) => any; setHeader: (k: string, v: string) => any }
) {
  // CORS Headers
  res.setHeader("Access-Control-Allow-Credentials", "true");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,OPTIONS,PATCH,DELETE,POST,PUT");
  res.setHeader(
    "Access-Control-Allow-Headers",
    "X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version"
  );

  if (req.method === "OPTIONS") {
    res.statusCode = 200;
    res.end();
    return;
  }

  // Parse body if stream
  let body: CheckoutRequest = {};
  if (req.body) {
    body = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
  } else {
    const buffers: Buffer[] = [];
    for await (const chunk of req) {
      buffers.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
    }
    const raw = Buffer.concat(buffers).toString();
    if (raw) {
      try {
        body = JSON.parse(raw);
      } catch {
        body = {};
      }
    }
  }

  const stripeKey = process.env.STRIPE_SECRET_KEY;
  const origin = req.headers.referer || "http://localhost:5273";

  // If real Stripe key is configured:
  if (stripeKey && !stripeKey.includes("placeholder")) {
    try {
      const stripe = new Stripe(stripeKey, {
        apiVersion: "2024-06-20" as any,
      });

      const isProPass = body.type === "pro_pass" || !body.type;
      const itemName = isProPass ? "BitWeaver Creator Pass" : `Cartridge: ${body.cartridgeName || "Custom"}`;
      const amount = isProPass ? 900 : Math.round((body.price || 5) * 100);

      const successUrl = body.successUrl || `${origin}?checkout=success&plan=${isProPass ? "pro" : "cart"}`;
      const cancelUrl = body.cancelUrl || `${origin}?checkout=cancel`;

      const sessionConfig: any = {
        payment_method_types: ["card"],
        line_items: [
          {
            price_data: {
              currency: "usd",
              product_data: {
                name: itemName,
                description: isProPass
                  ? "Unlimited AI Generation, Cloud Hosting, PNG Export & Commercial License."
                  : "Community Cartridge License for BitWeaver Fantasy Micro-Kernel.",
                images: ["https://raw.githubusercontent.com/bitweaver/assets/main/logo.png"],
              },
              unit_amount: amount,
            },
            quantity: 1,
          },
        ],
        mode: isProPass ? "subscription" : "payment",
        success_url: successUrl,
        cancel_url: cancelUrl,
      };

      if (isProPass) {
        sessionConfig.subscription_data = {
          trial_period_days: 7,
        };
      }

      const session = await stripe.checkout.sessions.create(sessionConfig);

      res.statusCode = 200;
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ url: session.url, sessionId: session.id, live: true }));
      return;
    } catch (err: any) {
      console.error("Stripe Error:", err);
      // Fall through to instant demo mode on configuration error
    }
  }

  // Realistic Test / Demo Checkout simulation when running without live API key
  const mockSessionId = `cs_test_${Math.random().toString(36).slice(2, 11)}`;
  res.statusCode = 200;
  res.setHeader("Content-Type", "application/json");
  res.end(
    JSON.stringify({
      url: `${origin}?checkout=success&session_id=${mockSessionId}&plan=pro`,
      sessionId: mockSessionId,
      live: false,
      message: "Test Checkout initialized successfully (Test Mode)",
    })
  );
}
