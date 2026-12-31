import { toFlag, useFormats } from "~/client/shared/hooks/useFormats";
import { usePrefs } from "~/client/shared/hooks/usePrefs";
import type { RevealDTO } from "~/modules/rooms/contracts/http/room";

export function PlaceName({ place }: { place: RevealDTO["place"] }) {
  const { locale } = usePrefs();
  const { country } = useFormats();

  return (
    <span>
      {place.city[locale]}{" "}
      <span className="whitespace-nowrap font-normal font-sans text-[0.75em] text-fg-muted">
        {toFlag(place.country)} {country(place.country)}
      </span>
    </span>
  );
}
