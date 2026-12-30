export function Meter({ share }: { share: number }) {
  return (
    <div className="h-2 overflow-hidden rounded-full bg-pressed">
      <div
        className="h-full origin-left animate-grow rounded-full bg-primary"
        style={{ width: `${Math.round(Math.min(1, share) * 100)}%` }}
      />
    </div>
  );
}
