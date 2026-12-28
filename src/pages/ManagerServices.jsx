import { LuImage, LuWrench } from "react-icons/lu";
import Skeleton from "../components/Skeleton.jsx";
import ListPagination, { LIST_PAGE_SIZE } from "../components/ListPagination.jsx";
import { confirmAction } from "../components/AppFeedback.jsx";
import PopupFormHeader from "../components/PopupFormHeader.jsx";
import { useEffect, useRef, useState } from "react";
import { FaEdit, FaPlus } from "react-icons/fa";
import { Empty, PageHeader, ServiceCatalogToolbar } from "../components/portal/PortalUi.jsx";
import ServiceArtwork from "../components/portal/ServiceArtwork.jsx";
import { money, name } from "../components/portal/portalFormat.js";
import { createService, getManagedCatalogs, getManagedServices, updateCatalog, updateService } from "../services/customerPortalService.js";
import "../styles/ManagerServices.css";
import "../styles/ManagerServicesStatus.css";
import "../styles/ServicesCatalog.css";

const empty = { name: "", description: "", imageUrl: "", serviceCatalogId: "", estimatedDurationMinutes: "", individualPrice: "", individuallyBookable: true, status: "active" };

export default function ManagerServices() {
  const [catalogs, setCatalogs] = useState([]);
  const [services, setServices] = useState([]);
  const [filter, setFilter] = useState("All");
  const [page, setPage] = useState(1);
  const groups = [
    { type: "Package", title: "Packages", items: catalogs },
    { type: "Service", title: "Individual services", items: services },
  ].filter(({ type }) => filter === "All" || type === filter);
  const visibleCount = groups.reduce((count, group) => count + group.items.length, 0);
  const currentPage = Math.min(page, Math.max(1, Math.ceil(visibleCount / LIST_PAGE_SIZE)));
  const pagedItems = groups.flatMap((group) => group.items.map((item) => ({ type: group.type, item })))
    .slice((currentPage - 1) * LIST_PAGE_SIZE, currentPage * LIST_PAGE_SIZE);
  const [editing, setEditing] = useState(null);
  const [editingCatalog, setEditingCatalog] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    Promise.all([getManagedCatalogs(), getManagedServices()])
      .then(([catalogRows, serviceRows]) => {
        setCatalogs(catalogRows);
        setServices(serviceRows);
      })
      .catch((failure) => setError(failure.message))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const toggleCatalog = async (catalog) => {
    const status = catalog.status === "active" ? "inactive" : "active";
    if (!(await confirmAction(`${status === "active" ? "Activate" : "Deactivate"} package “${catalog.name}”?`, { confirmLabel: status === "active" ? "Activate" : "Deactivate" }))) return;
    try {
      setError("");
      await updateCatalog(catalog.id, {
        name: catalog.name, description: catalog.description, imageUrl: catalog.imageUrl,
        packagePrice: catalog.packagePrice, estimatedDurationMinutes: catalog.estimatedDurationMinutes,
        currency: catalog.currency, status,
      });
      load();
    } catch (failure) { setError(failure.message); }
  };

  const toggleService = async (service) => {
    const status = service.status === "active" ? "inactive" : "active";
    if (!(await confirmAction(`${status === "active" ? "Activate" : "Deactivate"} service “${service.name}”?`, { confirmLabel: status === "active" ? "Activate" : "Deactivate" }))) return;
    try {
      setError("");
      await updateService(service.id, {
        name: service.name, description: service.description, imageUrl: service.imageUrl,
        serviceCatalogId: service.serviceCatalogId,
        estimatedDurationMinutes: service.estimatedDurationMinutes,
        individualPrice: service.individualPrice,
        individuallyBookable: service.individuallyBookable, status,
      });
      load();
    } catch (failure) { setError(failure.message); }
  };

  return (
    <section className="customer-portal services-catalog services-catalog-management">
      <PageHeader title="Manage Services" subtitle="Manage packages and individual services."
        action={<button className="cp-primary" type="button"
          onClick={() => setEditing({ ...empty, serviceCatalogId: catalogs.find((catalog) => catalog.status === "active")?.id || "" })}>
          <FaPlus aria-hidden="true" /> Add service
        </button>} />
      {error && <div className="ms-error" role="alert">{error}</div>}
      {loading ? <Skeleton variant="cards" label="Loading services" /> : <>
        <ServiceCatalogToolbar filter={filter} onFilter={setFilter} count={visibleCount} />
        {groups.map(({ type, title }) => {
          const items = pagedItems.filter((entry) => entry.type === type).map((entry) => entry.item);
          if (!items.length && visibleCount) return null;
          return (
          <section key={type} className="ms-catalog-group">
            <h2>{title}</h2>
            {items.length ? <div className="services-catalog-grid">
              {items.map((item) => {
                const isPackage = type === "Package";
                const price = isPackage ? item.packagePrice : item.individualPrice;
                const isActive = item.status === "active";
                return <article className="services-catalog-card" key={type + "-" + item.id}>
                  <ServiceArtwork key={item.imageUrl} item={{ ...item, type }} />
                  <div className="services-catalog-body">
                    <div>
                      <div className="services-management-status">
                        <small className="services-catalog-kind">{type}</small>
                        <span className={`ms-status ${item.status}`}>{item.status}</span>
                      </div>
                      <h3>{name(item)}</h3>
                      {item.description && <p>{item.description}</p>}
                    </div>
                    <div className="services-catalog-meta">
                      <strong>{price != null ? money(price, item.currency || "INR") : "Contact us"}</strong>
                      {item.estimatedDurationMinutes > 0 && <span>{item.estimatedDurationMinutes} min</span>}
                    </div>
                    <div className="services-catalog-actions">
                      <button type="button" className="cp-primary" onClick={() => isPackage ? setEditingCatalog(item) : setEditing(item)}><FaEdit aria-hidden="true" /> {isPackage ? "Edit package picture" : "Edit"}</button>
                      <button type="button" className="cp-secondary" onClick={() => isPackage ? toggleCatalog(item) : toggleService(item)}>
                        {isActive ? "Deactivate" : "Activate"}
                      </button>
                    </div>
                  </div>
                </article>;
              })}
            </div> : <Empty text={"No " + title.toLowerCase() + " available"} />}
          </section>
        ); })}
        <ListPagination page={currentPage} total={visibleCount} onPageChange={setPage} />
      </>}
      {editing && <ServiceDialog value={editing} catalogs={editing.id ? catalogs : catalogs.filter((catalog) => catalog.status === "active")} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />}
      {editingCatalog && <ServiceDialog isPackage value={editingCatalog} onClose={() => setEditingCatalog(null)} onSaved={() => { setEditingCatalog(null); load(); }} />}
    </section>
  );
}
function ServiceDialog({ value, catalogs, isPackage = false, onClose, onSaved }) {
  const imageInput = useRef(null);
  const [form, setForm] = useState(value);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [readingImage, setReadingImage] = useState(false);

  const change = (event) => {
    const { name, type, checked, value: fieldValue } = event.target;
    setForm((current) => ({ ...current, [name]: type === "checkbox" ? checked : fieldValue }));
  };

  const imageChange = (event) => {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/") || file.size > 2 * 1024 * 1024) {
      setError("Choose an image up to 2 MB.");
      input.value = "";
      return;
    }
    const reader = new FileReader();
    setReadingImage(true);
    reader.onload = () => {
      setError("");
      setForm((current) => ({ ...current, imageUrl: reader.result }));
    };
    reader.onerror = () => setError("Could not read this image.");
    reader.onloadend = () => setReadingImage(false);
    reader.readAsDataURL(file);
  };

  const submit = async (event) => {
    event.preventDefault();
    if (saving || readingImage) return;
    setSaving(true);
    setError("");
    try {
      if (isPackage) {
        await updateCatalog(value.id, {
          name: value.name,
          description: value.description,
          imageUrl: form.imageUrl,
          estimatedDurationMinutes: value.estimatedDurationMinutes,
          packagePrice: value.packagePrice,
          currency: value.currency,
          status: value.status,
        });
      } else {
        const body = {
          ...form,
          serviceCatalogId: Number(form.serviceCatalogId),
          estimatedDurationMinutes: Number(form.estimatedDurationMinutes),
          individualPrice: Number(form.individualPrice),
        };
        delete body.id;
        delete body.createdAt;
        delete body.updatedAt;
        delete body.deletedAt;
        if (value.id) await updateService(value.id, body);
        else await createService(body);
      }
      onSaved();
    } catch (failure) {
      setError(failure.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="ms-backdrop" onClick={(event) => {
      if (event.target === event.currentTarget && !saving) onClose();
    }}>
      <form className="ms-dialog ms-service-dialog" role="dialog" aria-modal="true"
        aria-labelledby="ms-service-title" onSubmit={submit}>
        <PopupFormHeader title={isPackage ? "Package picture" : value.id ? "Edit service" : "Add service"}
          titleId="ms-service-title" icon={LuWrench} onClose={onClose} disabled={saving} />
        <div className="ms-service-content">
          {error && <p className="ms-error" role="alert">{error}</p>}
          {isPackage && <p>{value.name}</p>}
          <fieldset className="ms-service-fields" disabled={saving}>
            {!isPackage && <>
              <label><span>Package<span className="required-mark" aria-hidden="true">*</span></span>
                <select name="serviceCatalogId" required value={form.serviceCatalogId} onChange={change}>
                  {catalogs.map((catalog) => <option key={catalog.id} value={catalog.id}>{catalog.name}</option>)}
                </select>
              </label>
              <label><span>Service name<span className="required-mark" aria-hidden="true">*</span></span>
                <input name="name" required maxLength={150} value={form.name} onChange={change} />
              </label>
              <label><span>Duration (minutes)<span className="required-mark" aria-hidden="true">*</span></span>
                <input name="estimatedDurationMinutes" type="number" min={1} required value={form.estimatedDurationMinutes ?? ""} onChange={change} />
              </label>
              <label><span>Price (INR)<span className="required-mark" aria-hidden="true">*</span></span>
                <input name="individualPrice" type="number" min={0} step="0.01" required value={form.individualPrice ?? ""} onChange={change} />
              </label>
              <label className="ms-service-wide">Description
                <textarea name="description" rows={2} value={form.description || ""} onChange={change} />
              </label>
              <label className="ms-check ms-service-wide">
                <input name="individuallyBookable" type="checkbox" checked={form.individuallyBookable} onChange={change} />
                Individually bookable
              </label>
            </>}
            <div className="ms-service-image ms-service-wide">
              {form.imageUrl
                ? <img src={form.imageUrl} alt={isPackage ? "Package preview" : "Service preview"} />
                : <span className="ms-service-image-icon"><LuImage aria-hidden="true" /></span>}
              <div className="ms-service-upload">
                <label>{isPackage ? "Package picture" : "Service picture"} <small>Optional · Up to 2 MB</small>
                  <input ref={imageInput} type="file" accept="image/*" disabled={readingImage} onChange={imageChange} />
                </label>
                {form.imageUrl && <button type="button" className="ms-remove-image" disabled={readingImage}
                  onClick={() => {
                    imageInput.current.value = "";
                    setForm((current) => ({ ...current, imageUrl: "" }));
                  }}>Remove image</button>}
              </div>
            </div>
          </fieldset>
        </div>
        <footer>
          <button type="button" disabled={saving} onClick={onClose}>Cancel</button>
          <button type="submit" disabled={saving || readingImage}>{saving ? "Saving…" : isPackage ? "Save picture" : "Save service"}</button>
        </footer>
      </form>
    </div>
  );
}
