import { getFoodImage } from "../foodImages";

function FoodImage({ subject, alt, className = "", fallbackIndex = 0, ...props }) {
  const fallback = getFoodImage("", fallbackIndex);

  const handleError = (event) => {
    const image = event.currentTarget;
    if (image.dataset.fallbackApplied !== "true" && image.src !== fallback) {
      image.dataset.fallbackApplied = "true";
      image.src = fallback;
      return;
    }
    image.style.visibility = "hidden";
  };

  return (
    <img
      className={className}
      src={getFoodImage(subject, fallbackIndex)}
      alt={alt}
      onError={handleError}
      {...props}
    />
  );
}

export default FoodImage;
