"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

export const PrintButton = () => <Button size="lg" className="px-4" onClick={() => window.print()}><Printer />Print or save as PDF</Button>;
