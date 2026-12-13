# Healthify: AI Nutrition Assistant

Healthify is a web application that tells you whether a food is good for **you**. Scan a packaged product (barcode, label photo or ingredient text) or photograph a cooked meal, and Healthify analyses its nutrition and ingredients against your health profile, goal, medical conditions and allergies. It then gives a clear verdict, tracks your meals, learns from your post-meal feedback, and answers your questions through an AI assistant.

> **Core idea: AI recognises, rules decide.** Google Gemini only identifies the food and its ingredients. The verdict itself comes from deterministic, explainable rules in `lib/nutrition.ts`, so the same input always gives the same result.

---

## Features

### Food analysis
- **Packaged food:** scan a barcode with the camera or type it in, photograph an ingredient label (read with in-browser OCR or Gemini Vision), or paste an ingredient list.
- **Unpackaged food:** take or upload a photo of a meal, type a dish name, or say it by voice. Gemini returns the dish, cuisine, visible items, likely ingredients, cooking methods and estimated nutrition for the portion.
- **Verdict:** each food is rated **great, good, moderate or poor** with reasons, harmful additives, processed-food markers, beneficial ingredients, allergen matches and vegetarian-diet alerts.
- **Autocorrect:** if the dish was identified wrongly, tell the assistant ("this is actually ...") and the analysis re-runs. Corrections are saved.

### Personalisation
- **Health profile:** age, sex, weight, height, activity level, goal (loss, maintain, gain), diet type, medical conditions (diabetes, hypertension, cholesterol, PCOS) and allergies.
- **Daily targets:** calories, protein, carbs, fat, fibre, and sugar and sodium limits are calculated with the Mifflin-St Jeor equation and adjusted for your goal and conditions.
- **Daily health check-in:** tell the app how you feel today (for example fever or stomach upset) and each scanned food is checked for suitability.

### Tracking and learning
- **Meal logging:** one tap to log a meal, with the meal type chosen from the time of day.
- **Dashboard:** live budget against your targets, a monthly nutrition timeline, a calendar and searchable meal history.
- **Post-meal feedback:** report symptoms after eating. Rash, itching or breathing difficulty flags a suspected allergy, and ingredients from that meal are added to your allergy list so future scans warn you.
- **AI assistant:** a chat that answers questions about your progress, meals and healthy habits using your own profile and recent meals.
- **Notifications:** meal-time reminders and alerts for protein progress, sugar over the limit and health conditions.

---

## Tech stack

| Layer | Technology |
|---|---|
| Framework | Next.js 13 (App Router), React 18, TypeScript |
| Styling and UI | Tailwind CSS, Radix UI / shadcn components, Sonner toasts, next-themes |
| AI | Google Gemini (`@google/generative-ai`) with automatic model fallback |
| Food data | Open Food Facts API |
| Scanning | `@zxing/browser` (barcode), Tesseract.js (OCR), Web Speech API (voice) |
| Charts | Recharts |
| Database | MongoDB (native driver) |

---

## How it works

```
User -> Scan (packaged / unpackaged) -> API route -> Gemini / Open Food Facts
     -> Rule engine (lib/nutrition.ts) -> FoodCard verdict
     -> Log meal -> Feedback -> Allergen learning -> Dashboard and AI chat
```

**Packaged food** (`/api/food/packaged`)
1. Barcode: Gemini identifies the product, and if it cannot, Open Food Facts is queried.
2. Label photo or text: ingredients are extracted (OCR or Gemini Vision), nutrition is estimated from reference ingredient profiles, and Gemini refines the harmful and beneficial ingredient lists.

**Unpackaged food** (`/api/food/unpackaged`)
1. The photo is compressed in the browser and sent to Gemini Vision.
2. If no result is returned and a dish name is available, Gemini analyses the dish by name.

Both paths finish in the same rule engine, which scores the food on protein, fibre, sugar, sodium, additives and allergens.

---

## Project structure

```
app/
  page.tsx                  Home page and daily check-in
  scan/packaged/            Packaged-food scanner
  scan/unpackaged/          Meal photo, voice and dish-name screen
  dashboard/                Budget, monthly timeline and history
  profile/                  Health profile and targets
  api/
    auth/                   register, login, logout, me
    profile/                get and save health profile
    food/packaged/          packaged-food analysis
    food/unpackaged/        meal analysis
    meals/                  list, save and delete meals
    meals/feedback/         symptom feedback and scan corrections
    chat/                   AI assistant
components/                 FoodCard, scanners, chat widget, dashboard parts
lib/
  nutrition.ts              Targets, rules, scoring and verdicts
  gemini.ts                 Gemini client with model fallback
  vision.ts                 Food-specific Gemini prompts
  auth.ts                   Password hashing and session tokens
  mongodb.ts                Database connection
  health-checkin.ts         Daily health state and advice
  meal-history.ts           Local and cloud meal merging
  notifications.ts          Live notifications
  food-db.ts                Dish list and helpers
  image-utils.ts, ocr.ts    In-browser image compression and OCR
```

---

## Getting started

### Prerequisites
- Node.js 18 or later
- A MongoDB database (local or Atlas)
- A Google Gemini API key from [Google AI Studio](https://aistudio.google.com/)

### Installation

```bash
git clone <your-repo-link>
cd <project-folder>
npm install
```

### Environment variables

Create a `.env` file in the project root (do not commit it):

```env
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/?retryWrites=true&w=majority
MONGODB_DB=healthify
GEMINI_API_KEY=your_gemini_api_key
AUTH_SECRET=a_long_random_secret_string
```

### Run

```bash
npm run dev        # development server at http://localhost:3000
npm run build      # production build
npm start          # run the production build
npm run lint       # lint
npm run typecheck  # TypeScript check
```

Camera access and barcode scanning require a secure context, so use `localhost` for development and HTTPS in production.

---

## API overview

| Route | Purpose |
|---|---|
| `POST /api/auth/register` | Create an account |
| `POST /api/auth/login` | Sign in |
| `GET /api/auth/me` | Current user and profile |
| `POST /api/auth/logout` | Sign out |
| `GET, POST /api/profile` | Read or save the health profile |
| `POST /api/food/packaged` | Analyse a packaged product |
| `POST /api/food/unpackaged` | Analyse a meal |
| `GET, POST, DELETE /api/meals` | List, log or delete meals |
| `POST /api/meals/feedback` | Save symptom feedback or a scan correction |
| `POST /api/chat` | Ask the AI assistant |

### Database collections

`users`, `profiles`, `meals`, `feedbacks`, `corrections`

---

## Known limitations and roadmap

- Photo-based estimates are approximate. Hidden oil, sugar and salt cannot be seen in an image, so results are shown with a confidence level and can be corrected.
- If Gemini is unavailable or over quota, meal analysis returns an error. Using the local dish list as an offline fallback is planned.
- Session tokens are not yet cryptographically signed, and the password handling and request authentication should be hardened before wider public use (signed JWT or NextAuth is planned).
- Allergy learning currently uses a single meal. Comparing ingredients across several meals is planned.
- Guest meals are kept in the browser and are not migrated to the account automatically after login.

---

## Disclaimer

Healthify gives general dietary guidance and is not a medical device or a substitute for advice from a doctor or dietitian. Nutrition values from images and labels are estimates.

## Data sources

Product data comes from [Open Food Facts](https://world.openfoodfacts.org/), an open database. Food recognition and analysis use Google Gemini.

## License

Add your license here (for example MIT).
