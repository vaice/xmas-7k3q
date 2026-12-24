// 自動生成ファイル（tools/encode-hints.mjs）。直接編集しないでください。
const K = "kei-merry-xmas-2026";
export const HINTS = [
  "OBIAWQ4NkfDrzvn6gvKT0bG00OLliq//jdT5mqzejuDMzrC40bftitWs",
  "iObAzu7WkfHwzvrWgvCG0bGc0tPIiq//jdT5mqzejuDMzrC40bftitWs",
  "iObwzu7mkfHwzvnDhcum0bKg3s3uiqzLhvPNmq/wjuD1wo6x",
  "iOb4zu70kfPXy+PVh+Wj0bGc1evkjJPhhvD/mqzWi8LpzrCi1LjJhui6juTUkfiSm+/pkKy03463",
  "jNHky+XdkfPXy9v3gvKD1oi41en3gYvmhvPUmqzHjuP7zrO23Yrq",
  "iObvzu7WkfHxzvnDhcuA0bGc1erJiqzphvPimq/zjuDMzrOe1o7Ghuu/i+vQkfi6m+zHkKyN07C+iOTvwtHk"
];
export function decodeHint(s) {
  const bin = atob(s);
  const bytes = Uint8Array.from(bin, (c, i) => c.charCodeAt(0) ^ K.charCodeAt(i % K.length));
  return new TextDecoder().decode(bytes);
}
