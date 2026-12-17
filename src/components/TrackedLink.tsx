"use client";

import { sendGAEvent } from "@next/third-parties/google";

type Props = React.AnchorHTMLAttributes<HTMLAnchorElement> & {
  /** Google Analytics event name sent when the link is clicked, e.g. "contact_whatsapp". */
  event: string;
};

/** A link that reports a named Google Analytics event when clicked. */
export default function TrackedLink({ event, onClick, children, ...rest }: Props) {
  return (
    <a
      {...rest}
      onClick={(e) => {
        sendGAEvent("event", event, { link_url: rest.href });
        onClick?.(e);
      }}
    >
      {children}
    </a>
  );
}
