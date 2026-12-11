import React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

interface AcademyDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  contentClassName?: string;
}

/** Accessible Radix + tailwindcss-animate modal dialog for Aadhyra Academy flows. */
export const AcademyDialog: React.FC<AcademyDialogProps> = ({
  open,
  onOpenChange,
  title,
  description,
  children,
  contentClassName,
}) => {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-midnight-navy/60 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 duration-200" />
        <DialogPrimitive.Content
          className={cn(
            "fixed left-1/2 top-1/2 z-50 -translate-x-1/2 -translate-y-1/2 bg-surface-container-lowest rounded-xl max-w-md w-[calc(100%-2rem)] p-xl shadow-2xl border border-outline-variant flex flex-col gap-md duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[state=closed]:slide-out-to-left-1/2 data-[state=closed]:slide-out-to-top-[48%] data-[state=open]:slide-in-from-left-1/2 data-[state=open]:slide-in-from-top-[48%]",
            contentClassName,
          )}
        >
          <div className="flex items-start justify-between gap-md">
            <DialogPrimitive.Title className="font-title text-title-lg text-midnight-navy">
              {title}
            </DialogPrimitive.Title>
            <DialogPrimitive.Close
              aria-label="Close modal"
              className="w-9 h-9 rounded-md hover:bg-surface-container-low flex items-center justify-center text-on-surface-variant transition-colors"
            >
              <X className="w-5 h-5" />
            </DialogPrimitive.Close>
          </div>

          {description && (
            <DialogPrimitive.Description className="font-body text-body-md text-on-surface-variant">
              {description}
            </DialogPrimitive.Description>
          )}

          {children}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
};
