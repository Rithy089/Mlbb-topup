export const freeFireDiamonds = [
  [25, 0.26],
  [100, 0.95],
  [310, 2.85],
  [520, 4.69],
  [1060, 9.20],
  [2180, 18.29],
  [5600, 45.99],
].map(([amount, priceUsd]) => ({
  id: `ff-${amount}`,
  nameEn: `${amount.toLocaleString("en-US")} Diamonds`,
  nameKm: `${amount.toLocaleString("en-US")} ?????`,
  priceUsd,
}));
