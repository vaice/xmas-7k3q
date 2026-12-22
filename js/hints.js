// 自動生成ファイル（tools/encode-hints.mjs）。直接編集しないでください。
const K = "kei-merry-xmas-2026";
export const HINTS = [
  "OBIAWQ4NkfDrzvn6gvKT0bG01erNiqz+hvD/mq/qhcf4zrOW0bfUhuuljuT0ncWs",
  "iObAzu7WkfHwzvrWgvCG0bGc0tPIiq//hvPcmqzmjuD3zrOW0bfUhuuljuT0ncWs",
  "iOb4zu70kfPXy+PVh+Wj0bGc1evkiqzrhvPlmq/1juDdy5Gq0bT5hui4juT+kfi6m+zHkKyN07C+iOTvwtHk",
  "iObwzu7mkfHwzvnDhcum0bKg1erLiqzzhvP2mqzejuDMzrC40bftitWs",
  "iObvzu7WkfHxzvnDhcuA0bGc1evkiqzBhvP2mqzojuP4zrOP0bfFgdGAjuTZkfimm+zukK++07OQiOTtzu/ukfDxwsTs",
  "hNnhydbLnc7wzvv8gvC80bGa1ej7iq7zhvPckK7QiND4zrOe0bTEhuqAjubOkfuRm+7ikK6607OYj93EzuzOkfL4zvrYgvCe0bKN1eruiq/khvPcmqz8juDSzrOA0bT4gM2KjuT/kfiHm+72kK6e07CKiObazu7tkfP1zvnvgvGm0bK62dfk"
];
export function decodeHint(s) {
  const bin = atob(s);
  const bytes = Uint8Array.from(bin, (c, i) => c.charCodeAt(0) ^ K.charCodeAt(i % K.length));
  return new TextDecoder().decode(bytes);
}
