import { useSessionUser } from "../services/session.js";
import { usePortalData } from "../components/portal/usePortalData.js";
import { PortalPageState } from "../components/portal/PortalUi.jsx";
import { Empty, PageHeader, Stat, VehicleCard } from "../components/portal/PortalUi.jsx";
import { useNavigate } from "react-router-dom";
import { FaArrowRight, FaCalendarAlt, FaCar, FaHistory, FaTools } from "react-icons/fa";
import { date } from "../components/portal/portalFormat.js";
import LiveUpdateNote from "../components/LiveUpdateNote.jsx";
import "../styles/Bookings.css";

export default function CustomerDashboard() {
  const user = useSessionUser();
  const portal = usePortalData({ poll: true });
  return <PortalPageState {...portal}>{<div className="customer-portal"><DashboardContent user={user} data={portal.data} lastUpdated={portal.lastUpdated} /></div>}</PortalPageState>;
}

function DashboardContent({ user, data, lastUpdated }) {
  const navigate = useNavigate();
  const active = data.bookings.filter((b) =>
    ["requested", "confirmed", "assigned", "in_progress"].includes(b.status),
  );
  const upcoming = active.sort((a, b) =>
    String(a.preferredDate).localeCompare(String(b.preferredDate)),
  )[0];
  const completed = data.bookings.filter((b) => b.status === "completed");
  const lastService = completed
    .slice()
    .sort((a, b) =>
      String(b.completedAt || b.preferredDate || "").localeCompare(
        String(a.completedAt || a.preferredDate || ""),
      ),
    )[0];
  return (
    <>
      <PageHeader
        title={`Welcome back, ${user.firstName}!`}
        subtitle="Manage your vehicles and keep them in top condition."
        action={<LiveUpdateNote lastUpdated={lastUpdated} />}
      />
      <section className="cp-hero">
        <div>
          <span>TRUSTED AUTOCARE</span>
          <h2>
            Reliable Service
            <br />
            for a Smoother Drive
          </h2>
          <p>Expert care, transparent updates and dependable service.</p>
          <button onClick={() => navigate("/book")}>
            Book a Service <FaArrowRight />
          </button>
        </div>
      </section>
      <div className="cp-stats">
        <Stat
          icon={<FaCalendarAlt />}
          label="Upcoming service"
          value={upcoming ? date(upcoming.preferredDate) : "None"}
        />
        <Stat
          icon={<FaTools />}
          label="Active bookings"
          value={active.length}
        />
        <Stat icon={<FaCar />} label="Vehicles" value={data.vehicles.length} />
        <Stat
          icon={<FaHistory />}
          label="Last service"
          value={
            lastService
              ? date(lastService.completedAt || lastService.preferredDate)
              : "No service yet"
          }
        />
      </div>
      <section className="cp-panel">
        <div className="cp-panel-title">
          <h2>My Vehicles</h2>
          <button onClick={() => navigate("/vehicles")}>
            View all <FaArrowRight />
          </button>
        </div>
        {data.vehicles.length ? (
          <div className="cp-vehicle-grid">
            {data.vehicles.slice(0, 2).map((v) => (
              <VehicleCard key={v.id} vehicle={v} />
            ))}
          </div>
        ) : (
          <Empty text="No vehicles added yet" />
        )}
      </section>
    </>
  );
}

