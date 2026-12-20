"use client";

import { useState, useEffect } from "react";
import { X } from "lucide-react";

export default function CookieConsent() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const consent = localStorage.getItem("cookie_consent");
    if (!consent) {
      setShow(true);
    }
  }, []);

  const accept = () => {
    localStorage.setItem("cookie_consent", "accepted");
    setShow(false);
  };

  const decline = () => {
    localStorage.setItem("cookie_consent", "declined");
    setShow(false);
  };

  if (!show) return null;

  return (
    <div className="fixed bottom-4 left-4 right-4 md:left-auto md:right-4 md:max-w-md bg-card border rounded-lg shadow-lg p-4 z-50">
      <div className="flex justify-between items-start gap-3">
        <div className="flex-1">
          <p className="text-sm font-medium">We use essential cookies</p>
          <p className="text-xs text-muted-foreground mt-1">
            Only essential cookies are used for authentication and preferences. No tracking or marketing cookies without your consent.
          </p>
          <a href="/privacy" className="text-xs text-primary underline mt-2 inline-block">
            Learn more
          </a>
        </div>
        <button onClick={decline} className="text-muted-foreground hover:text-foreground">
          <X size={16} />
        </button>
      </div>
      <div className="flex gap-2 mt-3">
        <button
          onClick={decline}
          className="flex-1 px-3 py-2 text-sm border rounded-md hover:bg-accent"
        >
          Decline
        </button>
        <button
          onClick={accept}
          className="flex-1 px-3 py-2 text-sm bg-primary text-primary-foreground rounded-md hover:opacity-90"
        >
          Accept
        </button>
      </div>
    </div>
  );
}
