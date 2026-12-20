"use client";

import * as React from "react";
import { Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { id } from "@/content/id";

/** Share sheet when the browser has one, otherwise copy the link and say so. */
export function ShareButton({ title }: { title: string }) {
  const [copied, setCopied] = React.useState(false);

  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title, url });
      else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
      }
    } catch {
      /* the user closed the share sheet, or the clipboard is blocked: nothing to report */
    }
  };

  return (
    <>
      <Button type="button" variant="ghost" className="min-h-11" onClick={share}>
        <Share2 className="mr-2 h-4 w-4" aria-hidden />
        {id.pdp.share}
      </Button>
      <span role="status" className="text-sm text-muted-foreground">
        {copied ? id.pdp.copied : ""}
      </span>
    </>
  );
}
