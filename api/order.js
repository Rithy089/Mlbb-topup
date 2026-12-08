export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ message: "Method not allowed" });
  }

  try {
    const { gameId, server, pack } = req.body;

    if (!gameId || !server || !pack) {
      return res.status(400).json({ message: "Missing fields" });
    }

    const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
    const CHAT_ID = process.env.TELEGRAM_CHAT_ID;

    const text = `
🎮 NEW MLBB ORDER

🆔 Game ID: ${gameId}
🌐 Server: ${server}

💎 Package: ${pack.label}
💰 Price: $${pack.price}

⚡ Status: Pending
    `;

    const telegramURL = `https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`;

    await fetch(telegramURL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: CHAT_ID,
        text,
      }),
    });

    return res.status(200).json({
      success: true,
      message: "Order sent to Telegram",
    });

  } catch (error) {
    return res.status(500).json({
      success: false,
      error: error.message,
    });
  }
}