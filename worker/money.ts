export const rmText = (sen: number) => "RM" + (sen / 100).toFixed(sen % 100 ? 2 : 0);
