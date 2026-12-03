"use client";

import { PrinterIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function PrintButton() {
  return <Button onClick={() => window.print()}><PrinterIcon /> Drukuj / zapisz PDF</Button>;
}
