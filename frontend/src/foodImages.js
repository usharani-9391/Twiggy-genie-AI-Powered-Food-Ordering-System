const foodImages = {
  biryani:
    "https://images.unsplash.com/photo-1589302168068-964664d93dc0?auto=format&fit=crop&w=1000&q=85",
  southIndian:
    "https://images.unsplash.com/photo-1668236543090-82eba5ee5976?auto=format&fit=crop&w=1000&q=85",
  pizza:
    "https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=1000&q=85",
  burger:
    "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=1000&q=85",
  dessert:
    "https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=1000&q=85",
  salad:
    "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=1000&q=85",
  meals: [
    "https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=1000&q=85",
    "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=1000&q=85",
    "https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?auto=format&fit=crop&w=1000&q=85",
  ],
};

const imageRules = [
  [/\b(biryani|biriyani|pulao|pilaf)\b/i, foodImages.biryani],
  [
    /\b(dosa|dosai|idli|iddly|uttapam|south indian|sambar|vada)\b/i,
    foodImages.southIndian,
  ],
  [/\b(pizza|pizzeria)\b/i, foodImages.pizza],
  [/\b(burgers?|hamburgers?|cheeseburgers?)\b/i, foodImages.burger],
  [
    /\b(desserts?|sweets?|cakes?|pastries?|ice creams?|gelato|brownies?|bakery)\b/i,
    foodImages.dessert,
  ],
  [/\b(salads?|healthy|vegan|greens)\b/i, foodImages.salad],
];

export function getFoodImage(subject = "", fallbackIndex = 0) {
  const subjects = Array.isArray(subject) ? subject : [subject];
  for (const value of subjects) {
    const text = String(value);
    const match = imageRules.find(([pattern]) => pattern.test(text));
    if (match) {
      return match[1];
    }
  }

  const index = Math.abs(Number(fallbackIndex) || 0) % foodImages.meals.length;
  return foodImages.meals[index];
}
