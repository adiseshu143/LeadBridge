import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils/cn";

const badgeVariants = cva(
  "inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium transition-colors",
  {
    variants: {
      variant: {
        default: "border-transparent bg-[#EFF6FF] text-[#2563EB]",
        secondary: "border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]",
        success: "border-[#BBF7D0] bg-[#F0FDF4] text-[#16A34A]",
        warning: "border-[#FDE68A] bg-[#FFFBEB] text-[#D97706]",
        destructive: "border-[#FECACA] bg-[#FEF2F2] text-[#DC2626]",
        outline: "border-[#E2E8F0] bg-white text-[#0F172A]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
