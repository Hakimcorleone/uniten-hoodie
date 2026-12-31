export const rm = (sen: number) =>
  "RM" + (sen / 100).toLocaleString("en-MY", { minimumFractionDigits: sen % 100 ? 2 : 0, maximumFractionDigits: 2 });
export const rm2 = (sen: number) => "RM" + (sen / 100).toLocaleString("en-MY", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const date = (ms: number) =>
  new Date(ms).toLocaleString("en-MY", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
