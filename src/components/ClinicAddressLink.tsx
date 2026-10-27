import { MapPin } from "lucide-react";
import { googleMapsUrl } from "@/lib/links/publicLinks";

type ClinicAddressLinkProps = {
  address: string;
  className?: string;
  /** Show the map pin before the address. */
  withIcon?: boolean;
  /** Accessible hint, e.g. "Open in Google Maps". */
  title?: string;
};

/** The clinic address as a link to Google Maps (the Maps app on phones). */
export default function ClinicAddressLink({ address, className, withIcon = true, title }: ClinicAddressLinkProps) {
  if (!address.trim()) {
    return null;
  }

  return (
    <a
      href={googleMapsUrl(address)}
      target="_blank"
      rel="noopener noreferrer"
      title={title}
      className={className}
      data-testid="clinic-address-link"
    >
      {withIcon ? <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" /> : null}
      <span className="underline decoration-current/40 underline-offset-4">{address}</span>
    </a>
  );
}
