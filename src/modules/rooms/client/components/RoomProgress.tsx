import { useDictionary } from "~/client/shared/hooks/useDictionary";
import { useApp } from "~/client/shared/stores/app";
import { isRoomOpening } from "~/modules/rooms/client/app/services/RoomService";

export function RoomProgress() {
  const { common } = useDictionary();
  const isActive = useApp(isRoomOpening);

  return (
    <div
      aria-hidden={!isActive}
      aria-label={common.loading}
      className="page-progress"
      data-active={isActive}
      role="progressbar"
    />
  );
}
