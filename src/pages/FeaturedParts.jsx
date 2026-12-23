import shock from "../assets/airbrake.png";
import spring from "../assets/spring.png";
import product1 from "../assets/product1.png";
import product2 from "../assets/product2.png";
const featuredProducts = [
  {
    img: shock,
    category: "Suspension & Steering",
    title: "Front Suspension Strut Mount-Supports stable suspension alignment.",
    price: "$6–$32",
    oldPrice: "$8–$35",
  },
  {
    img: product1,
    category: "Brakes",
    title: "Isuzu D-Max Brake Kit-Drilled brake rotors, red calipers, brake pads and brake lines.",
    price: "$3,370.00",
    oldPrice: "$3,850.00",
  },
  {
    img: spring,
    category: "Suspension & Steering",
    title: "Vehicle Suspension Coil Spring-Absorbs shocks, ensures comfort.",
    price: "$8.42 per coil",
    oldPrice: "$9.99 per coil",
  },
  {
    img: product2,
    category: "Suspension",
    title: "Ford Ranger PX 4x4 Lift Kit-Red shock absorbers, coil springs, leaf springs.",
    price: "$3,165.02",
    oldPrice: "$3,669.02",
  },
];


import parts from "../assets/landing-parts.jpg";
import { whatsapp } from "../services/workshop.js";

export default function FeaturedParts() {
  return (
    <section id="parts" className="vp-parts">
      <div className="vp-wrap vp-pair">
        <div>
          <h2>Parts for your car</h2>
          <p>Explore suspension, steering and braking parts. Check compatibility with our workshop before ordering.</p>
          <details>
            <summary>Browse parts</summary>
            {featuredProducts.map(part => (
              <a key={part.title} href={whatsapp + "?text=" + encodeURIComponent("Please confirm fit and availability for " + part.title)}>
                <img src={part.img} loading="lazy" alt="" />
                <span>{part.title}<br /><strong>{part.price} · Ask on WhatsApp ↗</strong></span>
              </a>
            ))}
          </details>
        </div>
        <img src={parts} alt="Suspension and braking components" loading="lazy" />
      </div>
    </section>
  );
}
