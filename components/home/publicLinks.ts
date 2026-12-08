/** The public site's pages, in the order of the top navigation and the footer. */
export const PUBLIC_LINKS: { href: string; label: string }[] = [
  { href: "/fresh-food", label: "Fresh food" },
  { href: "/how-it-works", label: "How it works" },
  { href: "/tracking", label: "Tracking" },
  { href: "/who-its-for", label: "Who it's for" },
  { href: "/pit-stops", label: "Pit-Stops" },
];

/** The roles people can sign up for, with the `?role=` value the register form preselects. */
export const JOIN_LINKS: { role: string; label: string }[] = [
  { role: "sender", label: "Sellers" },
  { role: "driver", label: "Drivers" },
  { role: "receiver", label: "Buyers" },
  { role: "pitstop", label: "Pit-Stop Providers" },
];
