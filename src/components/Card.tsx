import type { ComponentProps, ReactNode } from "react";
import { cx } from "./cx";

export function Card({ className, ...props }: ComponentProps<"div">) {
  return <div className={cx("rounded-list bg-surface p-4", className)} {...props} />;
}

export function List({ className, ...props }: ComponentProps<"ul">) {
  return (
    <ul className={cx("divide-y divide-line rounded-list bg-surface", className)} {...props} />
  );
}

export function ListRow({
  leading,
  title,
  detail,
  trailing,
}: {
  leading?: ReactNode;
  title: ReactNode;
  detail?: ReactNode;
  trailing?: ReactNode;
}) {
  return (
    <li className="flex min-h-16 items-center gap-3 px-4 py-3">
      {leading}
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{title}</p>
        {detail && <p className="text-sm text-muted">{detail}</p>}
      </div>
      {trailing}
    </li>
  );
}
