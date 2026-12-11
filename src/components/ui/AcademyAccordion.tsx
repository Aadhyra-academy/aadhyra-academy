import React from "react";
import * as AccordionPrimitive from "@radix-ui/react-accordion";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export interface FaqAccordionItem {
  id: string;
  question: string;
  answer: string;
}

interface AcademyAccordionProps {
  items: FaqAccordionItem[];
  defaultOpenId?: string;
  className?: string;
}

/** Smooth Radix + Tailwind-animate FAQ accordion styled with Aadhyra Academy surface tokens. */
export const AcademyAccordion: React.FC<AcademyAccordionProps> = ({
  items,
  defaultOpenId,
  className,
}) => {
  return (
    <AccordionPrimitive.Root
      type="single"
      collapsible
      defaultValue={defaultOpenId}
      className={cn("flex flex-col gap-md", className)}
    >
      {items.map((item) => (
        <AccordionPrimitive.Item
          key={item.id}
          value={item.id}
          data-gsap-faq
          className="bg-surface-container-lowest rounded-lg border border-outline-variant shadow-sm overflow-hidden transition-shadow duration-200 hover:shadow-md data-[state=open]:border-primary/40 data-[state=open]:shadow-md"
        >
          <AccordionPrimitive.Header className="flex">
            <AccordionPrimitive.Trigger className="group flex flex-1 items-center justify-between gap-md p-lg text-left hover:bg-surface-container-low transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
              <span className="font-title text-title-md text-midnight-navy">{item.question}</span>
              <ChevronDown
                className="w-5 h-5 text-on-surface-variant transition-transform duration-300 ease-out group-data-[state=open]:rotate-180 shrink-0"
                aria-hidden="true"
              />
            </AccordionPrimitive.Trigger>
          </AccordionPrimitive.Header>

          <AccordionPrimitive.Content className="overflow-hidden data-[state=open]:animate-accordion-down data-[state=closed]:animate-accordion-up">
            <div className="px-lg pb-lg pt-sm border-t border-outline-variant">
              <p className="font-body text-body-md text-on-surface-variant">{item.answer}</p>
            </div>
          </AccordionPrimitive.Content>
        </AccordionPrimitive.Item>
      ))}
    </AccordionPrimitive.Root>
  );
};
