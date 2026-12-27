"use client";

import * as React from "react";
import { HelpCircle } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { CLOUD_GLOSSARY, cn } from "@/lib/utils";

interface TermTooltipProps {
  term: keyof typeof CLOUD_GLOSSARY | string;
  description?: string;
  className?: string;
}

export function TermTooltip({ term, description, className }: TermTooltipProps) {
  const text = description ?? CLOUD_GLOSSARY[term];
  if (!text) return null;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          className={cn(
            "inline-flex items-center align-middle text-muted-foreground hover:text-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-full",
            className
          )}
          aria-label={`Explain ${term}`}
        >
          <HelpCircle className="h-3.5 w-3.5" />
        </button>
      </TooltipTrigger>
      <TooltipContent>
        <p className="font-semibold text-foreground mb-0.5">{term}</p>
        <p className="text-muted-foreground">{text}</p>
      </TooltipContent>
    </Tooltip>
  );
}
