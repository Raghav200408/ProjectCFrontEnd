import { useState } from "react";
import { name } from "./portalFormat.js";
import "../../styles/ServiceArtwork.css";

const illustrations = new Map([
  ["Package:standard vehicle maintenance package", [0, 0]],
  ["Service:engine oil and oil filter replacement", [1, 0]],
  ["Service:brake system inspection", [2, 0]],
  ["Service:tyre and wheel inspection", [3, 0]],
  ["Service:battery health check", [0, 1]],
  ["Service:fluid level inspection and top-up", [1, 1]],
  ["Service:air filter inspection", [2, 1]],
]);

export default function ServiceArtwork({ item }) {
  const [imageFailed, setImageFailed] = useState(false);
  const type = item.type === "Individual service" ? "Service" : item.type;
  const cell = illustrations.get(`${type}:${name(item).trim().toLowerCase()}`);
  if (item.imageUrl && !imageFailed) {
    return <span className="services-catalog-art">
      <img src={item.imageUrl} alt="" loading="lazy" onError={() => setImageFailed(true)} />
    </span>;
  }
  if (cell) {
    const [column, row] = cell;
    return <span className="services-catalog-art" aria-hidden="true">
      <span style={{ backgroundPosition: `${column * (100 / 3)}% ${row * 100}%` }} />
    </span>;
  }
  return null;
}
