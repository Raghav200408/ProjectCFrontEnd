import { LuSearch } from "react-icons/lu";
import "./PortalSearch.css";

export default function PortalSearch({ label, placeholder, value, onChange }) {
  return (
    <label className="portal-search">
      <span>{label}</span>
      <span className="portal-search-field">
        <LuSearch aria-hidden="true" />
        <input type="search" placeholder={placeholder} value={value} onChange={(event) => onChange(event.target.value)} />
      </span>
    </label>
  );
}
