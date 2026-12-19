import hero from "../assets/home-hero.png";
import "../styles/Home.css";
import orangeCar from "../assets/firstcar.png";
import greyCar from "../assets/secondcar.png";
import shock from "../assets/airbrake.png";
import spring from "../assets/spring.png";
import brakeService from "../assets/brake-service.png";

import product1 from "../assets/product1.png";
import product2 from "../assets/product2.png";
import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { bookingServiceOptions } from "../components/portal/BookingServicePicker.jsx";
import { money, name } from "../components/portal/portalFormat.js";
import { getCatalogs, getServices } from "../services/customerPortalService.js";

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
  const [services, setServices] = useState(null);
  const [catalogError, setCatalogError] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([getCatalogs(), getServices()])
      .then(([catalogs, services]) => {
        if (active) setServices(bookingServiceOptions({ catalogs, services }));
      })
      .catch(() => {
        if (active) setCatalogError(true);
      });
    return () => { active = false; };
  }, []);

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

              <p>
                Keep your vehicle running at its best with our comprehensive automotive care and repair solutions. 
                From routine maintenance and preventive servicing to advanced diagnostics and major mechanical repairs, 
                our experienced professionals are committed to delivering reliable, efficient, and high-quality service. 

              </p>
              <Link className="services-see-all" to="/book">See all</Link>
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

         
        <div className="services-showcase-track" id="service-cards" role="region" aria-label="Services and packages" tabIndex={0}>
          {catalogError ? (
            <p role="alert">The service catalog could not be loaded.</p>
          ) : services === null ? (
            <p role="status">Loading services…</p>
          ) : services.length === 0 ? (
            <p role="status">No services or packages are currently available to book.</p>
          ) : (
            <div className="services-marquee">
              {services.map((service) => {
                const isPackage = service.type === "Package";
                const price = isPackage ? service.packagePrice : service.individualPrice;
                return (
                  <article className="showcase-service-card" key={service.key}>
                    <div className="showcase-service-image">
                      <img src={service.imageUrl || brakeService} alt="" loading="lazy" />
                    </div>
                    <div className="showcase-service-content">
                      <span className="showcase-service-category">{service.type}</span>
                      <h3>{name(service)}</h3>
                      {service.description && <p>{service.description}</p>}
                      {price != null && <p>{money(price, service.currency || "INR")}</p>}
                      <div className="showcase-service-actions">
                        <Link className="showcase-book-btn" to={`/book?${new URLSearchParams({ selection: service.key })}`}>
                          {isPackage ? "Book Package" : "Book Service"}
                        </Link>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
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

