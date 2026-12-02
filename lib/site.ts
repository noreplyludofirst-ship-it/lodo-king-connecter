/** Product naming in one place, so the platform can be renamed without touching the UI. */
export const site = {
  name: "Match Arena",
  tagline: "Create and join paid 2-player matches with a price pool",
  /** What players call the game they play. The platform never runs the game itself. */
  externalGame: "game",
  disclaimer: "Matches are played in the official game app. This platform records each match and its result.",
} as const;
