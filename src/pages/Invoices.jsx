import { usePortalData } from "../components/portal/usePortalData.js";
import { PortalPageState } from "../components/portal/PortalUi.jsx";
import { date, money, name } from "../components/portal/portalFormat.js";
import { Empty, PageHeader } from "../components/portal/PortalUi.jsx";

export default function Invoices() {
  const portal = usePortalData();
  return <PortalPageState {...portal}><div className="customer-portal"><InvoicesContent data={portal.data} /></div></PortalPageState>;
}

function InvoicesContent({ data }) {
  const rows = data.bookings.filter(
    (b) => b.status === "completed" && b.bookingPrice != null,
  );
  return (
    <>
      <PageHeader
        title="Invoices"
        subtitle="Review charges recorded against completed services."
      />
      {rows.length ? (
        <div className="cp-table-wrap">
          <table>
            <thead>
              <tr>
                <th>Booking</th>
                <th>Vehicle</th>
                <th>Service</th>
                <th>Date</th>
                <th>Amount</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((b) => (
                <tr key={b.id}>
                  <td>{b.bookingReference}</td>
                  <td>
                    {b.vehicle?.make} {b.vehicle?.model}
                  </td>
                  <td>{name(b.service)}</td>
                  <td>{date(b.completedAt)}</td>
                  <td>
                    <b>{money(b.bookingPrice, b.currency || "INR")}</b>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="cp-note">
            Invoice document downloads require a future invoice API.
          </p>
        </div>
      ) : (
        <Empty text="No invoice records yet" />
      )}
    </>
  );
}

