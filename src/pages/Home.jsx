import hero from "../assets/home-hero.png";
import "../styles/Home.css";
import orangeCar from "../assets/firstcar.png";
import greyCar from "../assets/secondcar.png";
import shock from "../assets/airbrake.png";
import spring from "../assets/spring.png";
import brakeService from "../assets/brake-service.png";
import wheelAlignment from "../assets/wheel-alignment.png";
import towLoad from "../assets/tow-load.png";
import oil from "../assets/oil.png";
import serviceCar from "../assets/servicecar.png";
import guide from "../assets/guide.png";
import product1 from "../assets/product1.png";
import product2 from "../assets/product2.png";
/* SERVICE CARDS DATA */
const services = [
  {
    img: brakeService,
    alt: "Brake and suspension inspection",
    category: "MAINTENANCE",
    title: "Brakes & Suspension",
    text: "Keep your vehicle safe and stable with professional brake inspections and suspension checks.",
  },
  {
    img: wheelAlignment,
    alt: "Professional wheel alignment",
    category: "WHEEL CARE",
    title: "Wheel Alignment",
    text: "Improve handling, support even tyre wear and enjoy a smoother, more comfortable drive.",
  },
  {
    img: oil,
    alt: "Vehicle maintenance and engine care",
    category: "ENGINE CARE",
    title: "Oil Change & Engine Care",
    text: "Keep your engine running smoothly with regular oil changes and essential maintenance for better performance.",
  },
  {
    img: towLoad,
    alt: "Vehicle towing and load assessment",
    category: "ROADSIDE SUPPORT",
    title: "Tow & Load Assessment",
    text: "Understand safe towing limits and load requirements before heading out on your next journey.",
  },
];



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


function Home() {
  return (
    <main className="home-page">

      {/* HERO SECTION */}
      <section className="home-hero">
        <img
          src={hero}
          alt="Car suspension and brakes"
          className="home-hero-image"
        />

        <div className="home-hero-content">
          <h1>
            DRIVE WITH CONFIDENCE
            <br />
            EXPLORE EVERY ROAD
          </h1>

          <p>
            Quality suspension, brakes and vehicle solutions
            for every journey.
          </p>

          <a href="#services" className="home-hero-button">
            Explore Our Services
          </a>
        </div>
      </section>

     

      {/* VEHICLE PRODUCT FINDER SECTION */}
      <section className="vehicle-finder" id="vehicle-finder">

        <h2 className="vehicle-finder-title">
          Car & 4WD Suspension & Brakes Specialists
        </h2>

        <div className="vehicle-finder-layout">

          {/* LEFT SIDE */}
          <div className="vehicle-finder-side">
            <img
              src={orangeCar}
              alt="Orange pickup truck"
              className="vehicle-finder-car"
            />

            <img
              src={shock}
              alt="Suspension component"
              className="vehicle-finder-part vehicle-finder-shock"
            />
          </div>

          {/* CENTER CONTENT */}
          <div className="vehicle-finder-center">
            <h3>Find Products</h3>

            <p>That Suit Your Vehicle</p>

            <button
              type="button"
              className="vehicle-finder-button"
            >
              Set My Vehicle
            </button>
          </div>

          {/* RIGHT SIDE */}
          <div className="vehicle-finder-side">
            <img
              src={spring}
              alt="Suspension spring"
              className="vehicle-finder-part vehicle-finder-spring"
            />

            <img
              src={greyCar}
              alt="Grey SUV"
              className="vehicle-finder-car"
            />
          </div>

        </div>

      </section>

      {/* BOOK A SERVICE SECTION */}
      <section className="services-showcase" id="services">
        

          {/* HEADER */}
          <div className="services-showcase-header">
            <div className="services-showcase-intro">
              <h2>
                Services that
                
                we <em>provide</em>
              </h2>

              <div className="services-car">
                <img
                  src={serviceCar}
                  alt="Blue luxury car"
                />
              </div>

              <p>
                Keep your vehicle running at its best with our comprehensive automotive care and repair solutions. 
                From routine maintenance and preventive servicing to advanced diagnostics and major mechanical repairs, 
                our experienced professionals are committed to delivering reliable, efficient, and high-quality service. 

              </p>
              <button
                type="button"
                className="services-see-all"
              >
                See all
              </button>
            </div>

            <div className="services-showcase-decoration" aria-hidden="true">
              <svg viewBox="0 0 600 230" fill="none">
                <path d="M15 45 H180 Q235 45 235 100 T300 155 H600" />
                <path d="M90 190 H190 Q240 190 240 140 T300 90 H600" />
                <path d="M300 15 H430 Q475 15 475 65 V100 Q475 130 510 130 H600" />
                <circle cx="15" cy="45" r="2" />
                <circle cx="90" cy="190" r="2" />
              </svg>
            </div>
          </div>

         
{/* STATIC SERVICE CARDS */}
<div className="services-showcase-track" id="service-cards">
  <div className="services-marquee">
    {services.map((s, i) => (
      <article
        className="showcase-service-card"
        key={i}
      >
        <div className="showcase-service-image">
          <img src={s.img} alt={s.alt} />
          <span className="showcase-service-arrow">↗</span>
        </div>

        <div className="showcase-service-content">
          <span className="showcase-service-category">
            {s.category}
          </span>

          <h3>{s.title}</h3>
          <p>{s.text}</p>

          <div className="showcase-service-actions">
            <a
              href="#service-details"
              className="showcase-explore-link"
            >
              Learn More <span>→</span>
            </a>

            <button
              type="button"
              className="showcase-book-btn"
              onClick={() =>
                document.getElementById("booking")?.scrollIntoView({
                  behavior: "smooth",
                })
              }
            >
              <span className="booking-calendar">▦</span>
              Book Now
            </button>
          </div>
        </div>
      </article>
    ))}
  </div>
</div>
</section>
      
      

      {/* BUILT FOR PERFORMANCE */}
      <section className="performance-products" id="products">
        <div className="performance-products-heading">
          <span className="performance-eyebrow">
            <i></i>
            FEATURED PRODUCTS
            <i></i>
          </span>

          <h2>
            BUILT FOR <span>PERFORMANCE</span>
          </h2>

          <p>
            Discover our range of high-quality suspension, braking, and
            towing products, trusted by mechanics across Australia.
            Designed for durability and performance, these products
            help you tackle every road with confidence.
          </p>
        </div>

        <div className="performance-products-grid">
          {featuredProducts.map((product, index) => (
            <article className="performance-product-card" key={index}>
              <div className="performance-product-image">
                {index === 0 && (
                  <span className="performance-product-badge">
                    BEST SELLER
                  </span>
                )}

                {index === 1 && (
                  <span className="performance-product-badge">
                    POPULAR
                  </span>
                )}

                <img src={product.img} alt={product.title} />

                <span className="performance-product-arrow">↗</span>
              </div>

              <div className="performance-product-details">
                <span className="performance-product-category">
                  {product.category}
                </span>

                <h3>{product.title}</h3>

                <div className="performance-product-prices">
                  {product.oldPrice && (
                    <span className="performance-old-price">
                      {product.oldPrice}
                    </span>
                  )}

                  <span className="performance-current-price">
                    {product.price}
                  </span>
                </div>

                <a
                  href="#service-cards"
                  className="performance-product-button"
                >
                  <span>View Product</span>
                  <span className="performance-button-arrow">→</span>
                </a>
              </div>
            </article>
          ))}
        </div>
      </section>


    </main>
  );
}

export default Home;

