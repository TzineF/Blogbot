import * as React from "react";

import { cn } from "@/lib/utils";

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "flex min-h-[108px] w-full resize-y rounded-xl border border-border bg-field px-4 py-4 text-sm leading-relaxed outline-none transition-shadow placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-[3px] focus-visible:ring-primary/15 disabled:opacity-60",
        className,
      )}
      {...props}
    />
  );
}

export { Textarea };
