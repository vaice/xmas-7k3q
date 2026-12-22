// 自動生成ファイル（tools/encode-hints.mjs）。直接編集しないでください。
const K = "kei-merry-xmas-2026";
export const HINTS = [
  "OBIAWQ4NkfDrzvn6gvKT0bG01erNiqz+hvD/mq/qhcf4zrOW0bfUhuuljuT0ncWs",
  "iObAzu7WkfHwzvrWgvCG0bGc0tPIiq//hvPcmqzmjuD3zrOW0bfUhuuljuT0ncWs",
  "iOb4zu70kfPXy+PVh+Wj0bGc1evkiqzrhvPlmq/1juDdy5Gq0bT5hui4juT+kfi6m+zHkKyN07C+iOTvwtHk",
  "jNHky+XdkfPXy9v3gvKD1oi41en3gYvmhvPUmqzHjuP7zrO23Yrq",
  "iObwzu7mkfHwzvnDhcum0bKg1erLiqzzhvP2mqzejuDMzrC40bftitWs",
  "iObvzu7WkfHxzvnDhcuA0bGc1evkiqzBhvP2mqzojuP4zrOP0bfFgdGAjuTZkfmsm+/UkK6B07CJiOTizu/skfPXzvnpgvKM0bGC1en2jInKhvP/mqzSjuLkzrGc0bTXhuqejub6kfihm+zqkKy907C6iOTPzuzhkfDyzvrljs+s"
];
export function decodeHint(s) {
  const bin = atob(s);
  const bytes = Uint8Array.from(bin, (c, i) => c.charCodeAt(0) ^ K.charCodeAt(i % K.length));
  return new TextDecoder().decode(bytes);
}
