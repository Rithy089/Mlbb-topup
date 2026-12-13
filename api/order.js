/**
 * Deprecated legacy endpoint replaced by `/api/khqr/create` and `/api/orders`.
 * Disabled to prevent unauthenticated Telegram spam.
 */
export default function handler(_req, res) {
  return res.status(410).json({
    error: "Deprecated endpoint. Use POST /api/khqr/create instead.",
  });
}
