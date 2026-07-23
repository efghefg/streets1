# Version 2 redesign

- Rebuilt the interface as flat black-and-white 2D minimalism.
- Switched the UI typeface to Manrope with a system-grotesk fallback.
- Added blue, green, yellow, red and grey accents; each qualification zone has its own accent.
- Removed photographs from every screen except Addresses.
- Standardized participants as SVG flag + three-letter code + full street/square name.
- Separated Draw, Scoring and Advancement into independent tabs.
- Reduced core scoring to five criteria and three interaction formats: duel board, full-group ranking and 1–10 rating.
- Placed every duel belonging to one criterion on a single screen.
- Rebuilt advancement as a group-specific board with all participants and clickable empty qualification slots.
- Kept places and points hidden until the Results reveal button is used.
- Changed the Final Four to fully random semifinal pairings.
- Added a public final-stage progress table that does not expose hidden qualification results.
- Added a drawn knockout bracket, staged semifinal/final resolution, champion card and final ranking of all 60 entries.
- Preserved localStorage autosave, JSON export/import and the Supabase-ready state model.
