import { useEffect, useState } from "react";
import { FaEdit, FaPlus, FaTools } from "react-icons/fa";
import { createService, getManagedCatalogs, getManagedServices, updateCatalog, updateService } from "../services/customerPortalService.js";
import "../styles/ManagerServices.css";
import "../styles/ManagerServicesStatus.css";

const empty = { name: "", description: "", imageUrl: "", serviceCatalogId: "", estimatedDurationMinutes: "", individualPrice: "", individuallyBookable: true, status: "active" };

export default function ManagerServices() {
  const [catalogs, setCatalogs] = useState([]);
  const [services, setServices] = useState([]);
  const [editing, setEditing] = useState(null);
  const [editingCatalog, setEditingCatalog] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    Promise.all([getManagedCatalogs(), getManagedServices()])
      .then(([catalogRows, serviceRows]) => { setCatalogs(catalogRows); setServices(serviceRows); })
      .catch((failure) => setError(failure.message))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const toggleCatalog = async (catalog) => {
    const status = catalog.status === "active" ? "inactive" : "active";
    if (!window.confirm(`${status === "active" ? "Activate" : "Deactivate"} package “${catalog.name}”?`)) return;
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
    if (!window.confirm(`${status === "active" ? "Activate" : "Deactivate"} service “${service.name}”?`)) return;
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
    <section className="ms-page">
      <header>
        <div><h1>Manage Services</h1><p>Manage packages and individual services with active or inactive status.</p></div>
        <button onClick={() => setEditing({ ...empty, serviceCatalogId: catalogs.find((catalog) => catalog.status === "active")?.id || "" })}><FaPlus /> Add service</button>
      </header>
      {error && <div className="ms-error" role="alert">{error}</div>}
      {loading ? <p>Loading services…</p> : <>
        <h2>Packages</h2>
        <div className="ms-grid">
          {catalogs.map((catalog) => (
            <article key={`catalog-${catalog.id}`} className={catalog.status === "inactive" ? "inactive" : ""}>
              {catalog.imageUrl ? <img className="ms-service-image" src={catalog.imageUrl} alt="" /> : <span><FaTools /></span>}
              <div className="ms-service-state"><b>{catalog.name}</b><b className={`ms-status ${catalog.status}`}>{catalog.status}</b></div>
              <p>{catalog.description}</p>
              <footer>
                <button onClick={() => setEditingCatalog(catalog)}><FaEdit /> Edit package picture</button>
                <button className={catalog.status === "active" ? "danger" : "activate"} onClick={() => toggleCatalog(catalog)}>
                  {catalog.status === "active" ? "Deactivate" : "Activate"}
                </button>
              </footer>
            </article>
          ))}
        </div>
        <h2>Individual services</h2>
        <div className="ms-grid">
          {services.map((service) => (
            <article key={service.id} className={service.status === "inactive" ? "inactive" : ""}>
              {service.imageUrl ? <img className="ms-service-image" src={service.imageUrl} alt="" /> : <span><FaTools /></span>}
              <div className="ms-service-state">
                <small>{catalogs.find((catalog) => catalog.id === service.serviceCatalogId)?.name || "Package"}</small>
                <b className={`ms-status ${service.status}`}>{service.status}</b>
              </div>
              <h3>{service.name}</h3><p>{service.description}</p>
              <dl><div><dt>Duration</dt><dd>{service.estimatedDurationMinutes} min</dd></div><div><dt>Price</dt><dd>₹{Number(service.individualPrice || 0).toLocaleString("en-IN")}</dd></div></dl>
              <footer>
                <button onClick={() => setEditing({ ...service })}><FaEdit /> Edit</button>
                <button className={service.status === "active" ? "danger" : "activate"} onClick={() => toggleService(service)}>
                  {service.status === "active" ? "Deactivate" : "Activate"}
                </button>
              </footer>
            </article>
          ))}
        </div>
      </>}
      {editing && <ServiceDialog value={editing} catalogs={editing.id ? catalogs : catalogs.filter((catalog) => catalog.status === "active")} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />}
      {editingCatalog && <CatalogImageDialog value={editingCatalog} onClose={() => setEditingCatalog(null)} onSaved={() => { setEditingCatalog(null); load(); }} />}
    </section>
  );
}
function CatalogImageDialog({value,onClose,onSaved}){const [imageUrl,setImageUrl]=useState(value.imageUrl||""),[saving,setSaving]=useState(false),[error,setError]=useState("");const choose=e=>{const file=e.target.files?.[0];if(!file)return;if(!file.type.startsWith("image/")||file.size>2*1024*1024){setError("Choose an image no larger than 2 MB.");return;}const reader=new FileReader();reader.onload=()=>{setImageUrl(reader.result);setError("")};reader.onerror=()=>setError("Could not read this image.");reader.readAsDataURL(file)};const save=async e=>{e.preventDefault();setSaving(true);try{await updateCatalog(value.id,{name:value.name,description:value.description,estimatedDurationMinutes:value.estimatedDurationMinutes,packagePrice:value.packagePrice,currency:value.currency,status:value.status,imageUrl});onSaved()}catch(err){setError(err.message)}finally{setSaving(false)}};return <div className="ms-backdrop"><form className="ms-dialog" onSubmit={save}><header><h2>Package picture</h2><button type="button" onClick={onClose}>×</button></header><p>{value.name}</p>{error&&<div className="ms-error">{error}</div>}<label>Upload picture<input type="file" accept="image/*" onChange={choose}/><small>Image up to 2 MB.</small></label>{imageUrl&&<div className="ms-image-preview"><img src={imageUrl} alt="Package preview"/><button type="button" onClick={()=>setImageUrl("")}>Remove image</button></div>}<footer><button type="button" onClick={onClose}>Cancel</button><button disabled={saving}>{saving?"Saving…":"Save picture"}</button></footer></form></div>}
function ServiceDialog({value,catalogs,onClose,onSaved}){const [form,setForm]=useState(value),[saving,setSaving]=useState(false),[error,setError]=useState("");const change=e=>setForm({...form,[e.target.name]:e.target.type==="checkbox"?e.target.checked:e.target.value});const imageChange=e=>{const file=e.target.files?.[0];if(!file)return;if(!file.type.startsWith("image/")){setError("Choose an image file.");e.target.value="";return;}if(file.size>2*1024*1024){setError("Image must be 2 MB or smaller.");e.target.value="";return;}const reader=new FileReader();reader.onload=()=>{setError("");setForm(current=>({...current,imageUrl:reader.result}))};reader.onerror=()=>setError("Could not read this image.");reader.readAsDataURL(file)};const submit=async e=>{e.preventDefault();setSaving(true);setError("");const body={...form,serviceCatalogId:Number(form.serviceCatalogId),estimatedDurationMinutes:Number(form.estimatedDurationMinutes),individualPrice:Number(form.individualPrice)};delete body.id;delete body.createdAt;delete body.updatedAt;delete body.deletedAt;try{value.id?await updateService(value.id,body):await createService(body);onSaved()}catch(err){setError(err.message)}finally{setSaving(false)}};return <div className="ms-backdrop"><form className="ms-dialog" onSubmit={submit}><header><h2>{value.id?"Edit service":"Add service"}</h2><button type="button" onClick={onClose}>×</button></header>{error&&<div className="ms-error">{error}</div>}<label>Package<select name="serviceCatalogId" required value={form.serviceCatalogId} onChange={change}>{catalogs.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>Service name<input name="name" required maxLength="150" value={form.name} onChange={change}/></label><label>Description<textarea name="description" rows="3" value={form.description||""} onChange={change}/></label><label>Service picture<input type="file" accept="image/*" onChange={imageChange}/><small>Upload an image up to 2 MB.</small></label>{form.imageUrl&&<div className="ms-image-preview"><img src={form.imageUrl} alt="Service preview"/><button type="button" onClick={()=>setForm({...form,imageUrl:""})}>Remove image</button></div>}<div className="ms-row"><label>Duration (minutes)<input name="estimatedDurationMinutes" type="number" min="1" required value={form.estimatedDurationMinutes} onChange={change}/></label><label>Price (INR)<input name="individualPrice" type="number" min="0" step="0.01" required value={form.individualPrice} onChange={change}/></label></div><label className="ms-check"><input name="individuallyBookable" type="checkbox" checked={form.individuallyBookable} onChange={change}/> Individually bookable</label><footer><button type="button" onClick={onClose}>Cancel</button><button disabled={saving}>{saving?"Saving…":"Save service"}</button></footer></form></div>}
