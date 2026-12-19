"use client";

import { Copy } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";

export default function CopyCodeButton({ code }: { code: string }) {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      toast.success("Code copied.");
    } catch {
      // Blocked by the browser, or the page isn't on https.
      toast.error("Couldn't copy the code. Select it and copy it by hand.");
    }
  };

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      onClick={copy}
      aria-label={`Copy ${code}`}
      className="text-muted-foreground hover:text-foreground rounded-none"
    >
      <Copy className="size-4" />
    </Button>
  );
}
