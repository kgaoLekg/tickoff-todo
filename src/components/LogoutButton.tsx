"use client";

import { useState } from "react";
import { api } from "@/lib/client";

export default function LogoutButton() {
  const [busy, setBusy] = useState(false);
  return (
    <button
      className="btn btn-ghost"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await api("/api/auth/logout", "POST");
        } finally {
          // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- full reload clears client state
          window.location.href = "/login";
        }
      }}
    >
      Log out
    </button>
  );
}
