
import { useState } from "react";
import { Link } from "react-router-dom";
import "./Auth.css";

function Profile() {
    const currentUser = JSON.parse(
        localStorage.getItem("currentUser") || "null"
    );

    const profileKey = `userProfile_${currentUser.id}`;

    const savedProfile = JSON.parse(
        localStorage.getItem(profileKey) || "{}"
    );

  const [name, setName] = useState(savedProfile.name || "");
  const [phone, setPhone] = useState(savedProfile.phone || "");
  const [city, setCity] = useState(savedProfile.city || "");
  const [address, setAddress] = useState(savedProfile.address || "");
  const [diet, setDiet] = useState(savedProfile.diet || "Veg");
  const [allergies, setAllergies] = useState(
    savedProfile.allergies || []
  );
  const [budget, setBudget] = useState(
    savedProfile.budget || "300"
  );

  const allergyOptions = [
    "Peanuts",
    "Milk",
    "Gluten",
    "Soy",
    "Eggs",
  ];

  const handleAllergyChange = (allergy) => {
    setAllergies((previous) =>
      previous.includes(allergy)
        ? previous.filter((item) => item !== allergy)
        : [...previous, allergy]
    );
  };

  const handleSubmit = (event) => {
    event.preventDefault();

    const profile = {
      name,
      phone,
      city,
      address,
      diet,
      allergies,
      budget,
    };

    localStorage.setItem(
      profileKey,
      JSON.stringify(profile)
    );

    alert("Your profile has been saved successfully!");
  };

  return (
    <div className="auth-page">
      <form className="auth-card" onSubmit={handleSubmit}>
        <h2>My Food Profile</h2>

        <p>
          Help Genie understand your food preferences.
        </p>

        <label>Full Name</label>
        <input
          className="auth-input"
          placeholder="Enter your name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />

        <label>Phone Number</label>
        <input
          className="auth-input"
          type="tel"
          placeholder="Enter 10-digit phone number"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          pattern="[0-9]{10}"
          title="Enter a valid 10-digit phone number"
          required
        />

        <label>City</label>
        <input
          className="auth-input"
          placeholder="Enter your city"
          value={city}
          onChange={(e) => setCity(e.target.value)}
          required
        />

        <label>Delivery Address</label>
        <textarea
          className="auth-input"
          placeholder="Enter your complete delivery address"
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          required
        />

        <label>Food Preference</label>
        <select
          className="auth-input"
          value={diet}
          onChange={(e) => setDiet(e.target.value)}
        >
          <option value="Veg">Vegetarian</option>
          <option value="Jain">Jain</option>
          <option value="Eggetarian">Eggetarian</option>
          <option value="Non-Veg">Non-Vegetarian</option>
        </select>

        <label>Food Allergies</label>

        <div className="allergy-options">
          {allergyOptions.map((allergy) => (
            <label
              key={allergy}
              style={{
                display: "block",
                margin: "10px 0",
              }}
            >
              <input
                type="checkbox"
                checked={allergies.includes(allergy)}
                onChange={() => handleAllergyChange(allergy)}
              />
              {" "}{allergy}
            </label>
          ))}
        </div>

        <label>Food Budget (₹)</label>
        <input
          className="auth-input"
          type="number"
          min="1"
          value={budget}
          onChange={(e) => setBudget(e.target.value)}
          required
        />

        <button className="auth-submit" type="submit">
          Save Profile
        </button>

        <Link className="back-home" to="/">
          Back to Home
        </Link>
      </form>
    </div>
  );
}

export default Profile;

