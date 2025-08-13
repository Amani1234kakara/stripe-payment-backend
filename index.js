const express = require("express");
const cors = require("cors");
require("dotenv").config();
const stripe = require("stripe")(process.env.STRIPE_SECRET_KEY);

const app = express();

app.use(cors());
app.use(express.json());

// -------- Payment Intent Route --------
app.post('/create-payment-intent', async (req, res) => {
  try {
    const { items } = req.body;
    console.log("Items received:", items);

     if (!items || !Array.isArray(items)) {
      console.log("❌ Invalid items payload");
      return res.status(400).json({ error: "Invalid items payload" });
    }

    const calculateOrderAmount = (items) => {
      return items.reduce((total, item) => total + item.amount * 100, 0); // amount in paisa
    };

   const amount = calculateOrderAmount(items);
    console.log("✅ Calculated amount:", amount);

   const amountInPaise = calculateOrderAmount(items);
    if (amountInPaise < 5000) {
  throw new Error('Minimum amount should be ₹50. Please add more items.');
}
    const paymentIntent = await stripe.paymentIntents.create({
      amount: calculateOrderAmount(items),
      currency: 'inr',
      metadata: { integration_check: 'accept_a_payment' }
    });

    res.send({ clientSecret: paymentIntent.client_secret });
  } catch (error) {
    console.error("Stripe Error:", error.message);
    res.status(400).send({ error: { msg: error.message } });
  }
});

// -------- Checkout Session Route --------
app.post('/create-checkout-session', async (req, res) => {
  try {
    const { items } = req.body;

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: items.map(item => ({
        price_data: {
          currency: 'inr',
          product_data: {
            name: item.name,
          },
          unit_amount: item.amount * 100, // amount in paisa
        },
        quantity: item.quantity,
      })),
      mode: 'payment',
      success_url: `${req.headers.origin}/success`,
      cancel_url: `${req.headers.origin}/cancel`,
    });

    res.json({ url: session.url });
  } catch (error) {
    console.error("Checkout Session Error:", error.message);
    res.status(500).json({ error: error.message });
  }
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
