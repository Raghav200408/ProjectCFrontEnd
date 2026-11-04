
import React, { useState, useEffect } from "react";
import "../styles/learnmore.css";
import hero from "../assets/home-hero.png";
import serviceCar from "../assets/servicecar.png";
import Contact from "./Contact.jsx";
const services = [
  {
    title: "Wheel Adjustment",
    description:
      "Complete wheel alignment and adjustment for better handling, stability and driving comfort."
  },
  {
    title: "Brake Service",
    description:
      "Detailed brake inspection to ensure safe and reliable braking performance."
  },
  {
    title: "Washing Service",
    description:
      "Professional vehicle cleaning to maintain your car's appearance and cleanliness."
  },
  {
    title: "Engine Servicing",
    description:
      "Engine inspection and maintenance to ensure smooth and efficient vehicle performance."
  },
  {
    title: "Tyre Service",
    description:
      "Tyre condition, pressure and safety inspection for a smooth and secure ride."
  },
  {
    title: "Polishing Service",
    description:
      "Exterior polishing to restore your vehicle's shine and protect its finish."
  }
];

function LearnMore() {
  const [expanded, setExpanded] = useState(null);

  useEffect(() => {
    window.scrollTo({
      top: 0,
      left: 0,
      behavior: "instant"
    });
  }, []);

  const toggleInfo = (index) => {
    setExpanded(expanded === index ? null : index);
  };

  return (
    <div className="service-page">

      {/* Top Section */}
      <section className="service-header">

        <div className="breadcrumb">
          <a href="/">Home</a>
          <span>/</span>
          <span>$28 Brakes, Steering And Suspension Check</span>
        </div>

        <div className="service-heading">
          <h1>
            $28 Brakes, Steering,
            <br />
            And Suspension Check
          </h1>

          <a href="/book-service" className="book-btn">
            Book Service
          </a>
        </div>

      </section>

      {/* Car Inspection Services */}
      <section className="check-section car-diagram">

        {/* Wheel Adjustment */}
        <div className="service-point point-one">
          <h3>Wheel Adjustment</h3>
          <p>
            Complete wheel alignment and adjustment
            for better handling and driving stability.
          </p>

          

          {expanded === 0 && (
            <p className="info-description">
              {services[0].description}
            </p>
          )}
        </div>

        {/* Brake Service */}
        <div className="service-point point-two">
          <h3>Brake Service</h3>
          <p>
            Detailed brake inspection to ensure
            safe and reliable braking performance.
          </p>

          

          {expanded === 1 && (
            <p className="info-description">
              {services[1].description}
            </p>
          )}
        </div>

        {/* Washing Service */}
        <div className="service-point point-three">
          <h3>Washing Service</h3>
          <p>
            Professional vehicle cleaning to maintain
            your car's appearance.
          </p>

          
          {expanded === 2 && (
            <p className="info-description">
              {services[2].description}
            </p>
          )}
        </div>

        {/* Engine Servicing */}
        <div className="service-point point-four">
          <h3>Engine Servicing</h3>
          <p>
            Engine inspection and maintenance
            for smooth vehicle performance.
          </p>

          

          {expanded === 3 && (
            <p className="info-description">
              {services[3].description}
            </p>
          )}
        </div>

        {/* Central Car Image */}
        <img
          src={serviceCar}
          alt="Car inspection services"
          className="central-car"
        />
        {/* Dotted Connecting Lines */}
<svg className="car-connectors" viewBox="0 0 1000 600">
  <g
    fill="none"
    stroke="#f44336"
    strokeWidth="2"
    strokeDasharray="3 7"
    strokeLinecap="round"
  >
    <path d="M170 80 C170 220 230 220 280 270" />
    <path d="M500 80 C500 200 500 210 500 245" />
    <path d="M850 80 C850 250 790 220 720 270" />

    <path d="M170 470 C170 390 230 390 280 340" />
    <path d="M500 470 C500 400 500 390 500 355" />
    <path d="M830 430 C830 390 770 390 720 340" />
  </g>
</svg>

        {/* Tyre Service */}
        <div className="service-point point-five">
          <h3>Tyre Service</h3>
          <p>
            Tyre condition, pressure and safety
            inspection for a smooth ride.
          </p>

         

          {expanded === 4 && (
            <p className="info-description">
              {services[4].description}
            </p>
          )}
        </div>

        {/* Polishing Service */}
        <div className="service-point point-six">
          <h3>Polishing Service</h3>
          <p>
            Exterior polishing to restore shine
            and protect your vehicle.
          </p>

         

          {expanded === 5 && (
            <p className="info-description">
              {services[5].description}
            </p>
          )}
        </div>

      </section>

      {/* Service Information Section */}
      <section className="service-info">

        {/* Hero Section */}
        <div
          className="service-hero"
          style={{ backgroundImage: `url(${hero})` }}
        >

          <div className="report-card">

            <div className="report-card__icon">
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
              >
                <path
                  d="M5 12.5L9.5 17L19 7"
                  stroke="white"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>

            <h2 className="report-card__title">
              No Obligation Report
            </h2>

            <p className="report-card__text">
              You'll receive a report summarising the current status
              of all vital brakes, suspension and steering systems.
            </p>

            <p className="report-card__text report-card__text--note">
              A Pedders Specialist explains everything!
            </p>

          </div>

        </div>

        {/* Book Service Button */}
        <div className="book-row">
          <a href="/book-service" className="btn-book">
            Book Service
          </a>
        </div>

        {/* Reasons Section */}
        <div className="reasons">

          <h2 className="reasons__title">
            Reasons Why You Need The $28 Brakes,
            <br />
            Steering And Suspension Check
          </h2>

          <p>
            At Pedders, we're all about ensuring safe journeys for
            our customers. This is why we offer our comprehensive
            Brakes, Steering, and Suspension Check for only $28.
          </p>

          <p>
            We take your vehicle on a journey through a series of
            thorough checks and inspections including a test drive,
            shock absorber and brake test, undercar inspection and
            battery test.
          </p>

          <p>
            Throughout the service our expert Technicians will
            document each step and photograph or video any worn
            components so you have complete transparency on the
            condition of your vehicle.
          </p>

          <p>
            At the end of the service you will receive a detailed
            report and no obligation quote to replace any worn or
            damaged components that may be impacting the safety
            and handling of your vehicle.
          </p>

        </div>

      </section>
<Contact />
    </div>
  );
}

export default LearnMore;
