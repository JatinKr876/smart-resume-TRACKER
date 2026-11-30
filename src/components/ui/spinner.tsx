import { cn } from "@/lib/utils";

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      role="status"
      aria-label="Loading"
      className={cn(
        "inline-block h-4 w-4 animate-spin rounded-full border-2 border-zinc-300 border-t-zinc-900",
        className
      )}
    />
  );
}

export function PageLoader({ label = "Loading workspace..." }: { label?: string }) {
  return (
    <div className="flex min-h-[320px] flex-col items-center justify-center gap-3 text-sm text-zinc-500">
      <Spinner className="h-5 w-5" />
      <span>{label}</span>
    </div>
  );
}
