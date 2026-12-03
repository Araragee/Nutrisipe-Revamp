# Sizzl mobile (Expo)

React Native client for the existing Express API in `../backend` (unchanged). Built from the Sizzl design handoff.

```bash
cp .env.example .env        # EXPO_PUBLIC_API_URL; use your LAN IP on a real device
npm install
npx expo start              # i / a for simulator, w for web
npm run typecheck
```

- Routes: `src/app` — `index` (landing, 3D bowl), `auth`, `(tabs)/{index,explore,plan,groceries,profile}`, `recipe/[id]`, `cook/[id]`.
- Auth: the backend's httpOnly `auth_token` cookie (native networking keeps it; web needs `CORS_ORIGIN` to include `http://localhost:8081`).
- 3D: `src/three` — `fiber.ts` (native, expo-gl) / `fiber.web.ts` (DOM) shim.
- Runs in Expo Go: no custom native modules.

Known gaps vs. the mockup:
- Only `/posts/recommendations` (For You) embeds recipe nutrition; Following/Trending/search/profile cards hide the kcal/protein pills and Nutri-Score until the recipe is opened.
- Edit profile has no mobile screen yet (shows a toast).
