export const RequestLimits = {
  requests: { name: "requests", limit: 600, windowMs: 10_000 },
  newRooms: { name: "new-rooms", limit: 10, windowMs: 60_000 },
  wrongGuesses: { name: "wrong-guesses", limit: 30, windowMs: 60_000 },
} as const;

export const MaxStreamsPerAddress = 120;
