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
    let observer;
    const render = () => {
      if (!active || !window.google || !container.current) return;
      window.google.accounts.id.initialize({ client_id: clientId, callback: ({ credential }) => credential && callback.current(credential) });
      let previousWidth;
      const renderAtAvailableWidth = () => {
        if (!active || !container.current) return;
        const width = Math.min(300, Math.floor(container.current.clientWidth));
        if (width < 1 || width === previousWidth) return;
        previousWidth = width;
        container.current.replaceChildren();
        window.google.accounts.id.renderButton(container.current, { theme: "outline", size: "large", text: "continue_with", width });
      };
      renderAtAvailableWidth();
      observer = new ResizeObserver(renderAtAvailableWidth);
      observer.observe(container.current);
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
    return () => { active = false; observer?.disconnect(); };
  }, [clientId]);
  if (!clientId) return null;
  return <div style={{ marginTop: 18 }}><div ref={container} />{error && <p role="alert">{error}</p>}</div>;
}
