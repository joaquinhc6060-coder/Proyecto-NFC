// Campaign dates include Chile's UTC offset so the offer ends at local midnight.
export function applyPromotion(product, now = new Date()) {
  if (!product.promotion) return product;
  const { startsAt, endsAt } = product.promotion;
  const time = new Date(now).getTime();
  if (time >= Date.parse(startsAt) && time < Date.parse(endsAt)) return product;
  const { regularPrice, promotion, ...rest } = product;
  return { ...rest, price: regularPrice };
}
