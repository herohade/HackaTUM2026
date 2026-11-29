# Screens: design decisions

The screens follow the design canvas (https://claude.ai/artifact/Echo9HdjuAaGTKELc8z2Zv). A copy of every
mockup is in `design/screens/*.dc.html`, described screen by screen in `design/INVENTORY.md` (so coding agents
can read the design without access to the canvas). How we work with git is in `CLAUDE.md`.

Code comments point here for these decisions, where the app differs from the canvas:

- Coin balance everywhere = the real balance (the canvas shows 602 on Home and 637 elsewhere).
- The Ranks tab always opens "Ranks: local and beyond" (`RanksScope`); the old Leaderboard goes.
- Scoring follows the fair-play rules: coins for every game, community points for variety, no win bonus.
  The older Result and Match screens' "+10 / win bonus" copy is out of date.
- Onboarding has 2 steps, not 3, and "Continue with Google" also goes through onboarding.
- Kindl's colour: the in-app navy `#1B1340`.
- Screens nothing links to: "Community goal reached" opens when a spot reaches its weekly goal; Host tools from
  the home spot page for hosts; the Weekly recap from its notification.
