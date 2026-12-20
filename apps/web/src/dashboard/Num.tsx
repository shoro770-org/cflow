import type { ReactNode } from "react";

/** A number shown inside right-to-left text: isolated left-to-right so the minus sign stays in front. */
export function Num({ children }: { children: ReactNode }) {
  return (
    <span dir="ltr" style={{ unicodeBidi: "isolate" }}>
      {children}
    </span>
  );
}
