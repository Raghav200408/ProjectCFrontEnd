import { useEffect, useRef, useState } from "react";

export default function GoogleSignIn({ onCredential }) {
  const container = useRef(null);
  const callback = useRef(onCredential);
  callback.current = onCredential;
  const [error, setError] = useState("");
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
  useEffect(() => {
    if (!clientId) return;
    let active = true;
    const render = () => {
      if (!active || !window.google || !container.current) return;
      window.google.accounts.id.initialize({ client_id: clientId, callback: ({ credential }) => credential && callback.current(credential) });
      window.google.accounts.id.renderButton(container.current, { theme: "outline", size: "large", text: "continue_with", width: 300 });
    };
    if (window.google) render();
    else {
      const script = document.createElement("script");
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.onload = render;
      script.onerror = () => active && setError("Google sign-in could not load.");
      document.head.appendChild(script);
    }
    return () => { active = false; };
  }, [clientId]);
  if (!clientId) return null;
  return <div style={{ marginTop: 18 }}><div ref={container} />{error && <p role="alert">{error}</p>}</div>;
}
