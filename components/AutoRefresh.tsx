"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

// Prosta synchronizacja między urządzeniami: odświeża dane co 20 s i po powrocie do karty.
export default function AutoRefresh() {
  const router = useRouter();
  useEffect(() => {
    const tick = () => document.visibilityState === "visible" && router.refresh();
    const id = setInterval(tick, 20000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [router]);
  return null;
}
