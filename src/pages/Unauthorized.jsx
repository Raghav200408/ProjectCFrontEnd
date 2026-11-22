import { Link } from "react-router-dom";
import "./Unauthorized.css";

export default function Unauthorized() {
  return (
    <main className="unauthorized-page">
      <section>
        <p className="unauthorized-code">403</p>
        <h1>This page isn’t available for your account</h1>
        <p>Your signed-in role does not have access to this screen.</p>
        <Link to="/dashboard">Return to dashboard</Link>
      </section>
    </main>
  );
}
