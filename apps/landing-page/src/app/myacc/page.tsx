"use client";

import { useEffect } from "react";

/** /myacc is retired: keep old links and in-flight Meta OAuth callbacks working. */
export default function MyAccRedirect() {
  useEffect(() => {
    window.location.replace(`/myvalue${window.location.search}${window.location.hash}`);
  }, []);
  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", fontFamily: "serif" }}>
      <p>
        This page moved to <a href="/myvalue">/myvalue</a>.
      </p>
    </main>
  );
}
