// 自動生成ファイル（tools/encode-hints.mjs）。直接編集しないでください。
const K = "kei-merry-xmas-2026";
export const HINTS = [
  "hNnhydbLnc7wzvvrgvCB0bOh0+TViqzDgcr5mq/qjuDdzrOu0bfvhuiLjuTNkfulm+znnJGz",
  "hNnhydbLnc7wyvbpiOWP0bGc1erqiqzJgtzDmqzWidnezrCi2pDghuiLjuTNkfulm+znnJGz",
  "hNnhydbLnc7wzvnniNGF16Gw08vRiqzDhvDNmq/SjuLYzrOe0bfphuipjuTSkfiGm+zqkKy907C6iOTPzuzhkfDyzvrljs+s",
  "hNnhydbLnc7wy+TBgvKN0bGY1erLiqzphvPTmqzIjuPgyYq60bfFg8eYjufgmt+mm+zHkKyN07C+iOTvwtHk",
  "hNnhydbLnc7wyP7aieeY14qZ1erLj4XHhvPcmqzhjuD+xKSj0bT5huiDjuTskfipm+zHkKyN07C+iOTvwtHk",
  "hNnhydbLnc7wzvv8gvC80bGa1ej7iq7zhvPckK7QiND4zrOe0bTEhuqAjubOkfuRm+7ikK6607OYj93EzuzOkfL4zvrYgvCe0bKN1eruiq/khvPcmqz8juDSzrOA0bT4gM2KjuT/kfiHm+72kK6e07CKiObazu7tkfP1zvnvgvGm0bK62dfk"
];
export function decodeHint(s) {
  const bin = atob(s);
  const bytes = Uint8Array.from(bin, (c, i) => c.charCodeAt(0) ^ K.charCodeAt(i % K.length));
  return new TextDecoder().decode(bytes);
}
