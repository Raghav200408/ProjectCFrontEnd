import { useRef } from "react";
import { ArrowLeft, ArrowRight, Star, Quote, CalendarClock, CarFront, History, ReceiptText } from "lucide-react";
import "../styles/HomeSections.css";

const benefits = [
  [CarFront, "Vehicle profiles", "Keep the details of all your cars in one place."],
  [ReceiptText, "Clear pricing", "Compare services and package prices before booking."],
  [CalendarClock, "Flexible booking", "Request a new appointment time when plans change."],
  [History, "Service records", "Look up past visits and invoices whenever you need them."],
];

const questions = [
  ["Can I change my appointment?", "Open My Bookings, select an upcoming appointment and choose Reschedule if available."],
  ["How do I track my service?", "Log in and open My Bookings to see the latest status, including when your car is ready for pickup."],
  ["Can I add more than one vehicle?", "Yes. Open My Vehicles and select Add Vehicle to register another car."],
  ["Where can I find my bills?", "Open Invoices in your customer account to view your service bills."],
];

export function WhyChooseUs() {
  return (
    <section className="home-info home-benefits" id="why-choose-us">
      <h2>Why choose <em>Vishwa’s Car Professional?</em></h2>
      <div className="home-benefit-list">
        {benefits.map(([Icon, title, text]) => (
          <div key={title}>
            <Icon aria-hidden="true" size={28} />
            <h3>{title}</h3>
            <p>{text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

// Preview content only. Publish only reviews approved for public display.
const stories = import.meta.env.DEV ? [
  { author: "Ananya", service: "Oil change", date: "2026-12-18", vehicle: "Hyundai Creta", rating: 5, text: "I moved my appointment to Saturday without having to call the workshop." },
  { author: "Ravi", service: "Brake inspection", date: "2026-12-14", vehicle: "Toyota Camry", rating: 5, text: "I checked the status before leaving work and knew exactly when to pick up the car." },
  { author: "Meera", service: "Wheel alignment", date: "2026-12-10", vehicle: "Maruti Suzuki Swift", rating: 5, text: "When I sold my car, I had the invoices for all my visits in one place." },
] : [];

export function CustomerStories() {
  const track = useRef(null);
  function move(direction) {
    const row = track.current;
    const step = row.children[1].offsetLeft - row.children[0].offsetLeft;
    const last = row.scrollWidth - row.clientWidth;
    const next = row.scrollLeft + direction * step;
    row.scrollLeft = direction > 0 && row.scrollLeft >= last - 1 ? 0
      : direction < 0 && row.scrollLeft <= 1 ? last : next;
  }

  return (
    <section id="reviews" className="vp-reviews" aria-labelledby="reviews-title">
      <div className="vp-wrap">
        <div className="vp-row">
          <div>
            <span className="vp-label">Customer reviews</span>
            <h2 id="reviews-title">{stories.length ? "What our customers say" : "Share your experience"}</h2>
          </div>
          {stories.length > 1 && <div className="review-controls">
            <button type="button" aria-label="Previous review" onClick={() => move(-1)}><ArrowLeft /></button>
            <button type="button" aria-label="Next review" onClick={() => move(1)}><ArrowRight /></button>
          </div>}
        </div>
        {stories.length ? <>
          <small>Sample reviews · Local preview only</small>
          <div ref={track} className="review-track">
            {stories.map(({author, vehicle, service, date, rating, text}) => (
              <figure key={author + vehicle}>
                <div className="vp-row">
                  <span className="review-rating" role="img" aria-label={rating + " out of 5 stars"}>
                    {Array.from({length: 5}, (_, i) => <Star key={i} aria-hidden="true" fill={i < rating ? "currentColor" : "none"} />)}
                  </span>
                  <Quote className="review-quote" aria-hidden="true" />
                </div>
                {(service || date) && <div className="review-details">
                  {service && <strong>{service}</strong>}
                  {date && <time dateTime={date}>{new Date(date).toLocaleDateString("en-IN", {
                    day: "numeric", month: "short", year: "numeric", timeZone: "UTC"
                  })}</time>}
                </div>}
                <blockquote>{text}</blockquote>
                <figcaption>
                  <span aria-hidden="true">{author[0]}</span>
                  <div><strong>{author}</strong><small>{vehicle}</small></div>
                </figcaption>
              </figure>
            ))}
          </div>
        </> : <p>Visited our workshop? <a className="vp-link" href="#feedback">Leave a review <ArrowRight /></a></p>}
      </div>
    </section>
  );
}

export function HomeQuestions() {
  return (
    <section className="home-info home-questions" id="faq">
      <h2>Common <em>questions</em></h2>
      {questions.map(([question, answer], index) => (
        <details key={question} open={index === 0}>
          <summary>{question}</summary>
          <p>{answer}</p>
        </details>
      ))}
    </section>
  );
}
