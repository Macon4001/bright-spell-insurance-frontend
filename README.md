# Bright Spell | Insurance: web app

A quote-to-purchase journey for small-business insurance, told as a weather forecast. The customer starts under a
storm and answers a few plain questions. With every answer the sky clears, until they're covered under clear skies.

It is a prototype: Bright Spell is a fictional insurer, all figures are sample data, no real cover is created and no
real payments are taken.

<p>
  <img src="docs/screenshots/01-start.jpg" alt="The first question, under a storm" width="49%" />
  <img src="docs/screenshots/08-covered.jpg" alt="The confirmation page, under clear skies with a rainbow" width="49%" />
</p>

## The journey

The story the prototype tells: **Willow Bakery** in Bristol quotes with 2 employees (£65 a month), corrects it to 4
(£82 a month), accepts and pays. Each step has its own sky, which you can see in the header label.

| Step                | Sky                           | What happens                                                    |
| ------------------- | ----------------------------- | --------------------------------------------------------------- |
| `/quote/activity`   | Today: storms, clearing later | What the business does                                          |
| `/quote/business`   | Heavy showers                 | Name, address and contact                                       |
| `/quote/cover`      | Light rain, clearing          | Public liability and business equipment, and what's not covered |
| `/quote/details`    | Sunny spells                  | Employees, turnover, claims and start date                      |
| `/quote/summary`    | Sunny spells                  | Check the answers before pricing                                |
| `/quote/review`     | Sunny intervals               | The price, with any answer correctable in place                 |
| `/buy/accept`       | Sunny intervals               | Accept the quote                                                |
| `/buy/checkout`     | Almost clear                  | Pay the first month with a test card                            |
| `/buy/confirmation` | Today: clear skies            | The policy and the receipt, and a printable policy schedule     |

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/02-storm.jpg" alt="Tell us about your business, under heavy showers" /></td>
    <td width="50%"><img src="docs/screenshots/03-cover.jpg" alt="Choosing cover as the rain clears" /></td>
  </tr>
  <tr>
    <td>About your business: the forecast in the sidebar fills in as you answer.</td>
    <td>Choosing cover, with the exclusion stated up front.</td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/04-price.jpg" alt="The quote: £65 a month" /></td>
    <td><img src="docs/screenshots/05-correct.jpg" alt="Correcting the employee count in the answers panel" /></td>
  </tr>
  <tr>
    <td>The price is in: £65 a month for 2 employees.</td>
    <td>Change your answers: everything is editable, and only the employee count changes the price.</td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/06-repriced.jpg" alt="The revised quote: £82 a month, with the reason" /></td>
    <td><img src="docs/screenshots/07-checkout.jpg" alt="Checkout: your cover, in clear skies" /></td>
  </tr>
  <tr>
    <td>The revised price says what changed and why, against the old one.</td>
    <td>Checkout, with the test cards on the page.</td>
  </tr>
</table>

### The pressure chart

A small 3D weather map (three.js) of the customer's own island, with Willow Bakery's shop on it. It follows the same
weather as the sky: a deep low with fronts and rain at the start, then a high that builds as the quote comes together.
The caption under it says in one sentence where the customer stands. It is shown from desktop widths up and hidden on
phones.

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/diorama-storm.png" alt="The pressure chart under a deep low: heavy showers" /></td>
    <td width="50%"><img src="docs/screenshots/diorama-after.png" alt="The pressure chart under a high: clear skies" /></td>
  </tr>
  <tr>
    <td>Before a price: "Your shop isn't covered yet."</td>
    <td>Once bought: "Your shop is covered from today."</td>
  </tr>
</table>

### The policy schedule

**Print your policy** (or Save as PDF) on the confirmation page produces a formal one-page A4 schedule: key facts,
the policyholder, the schedule of cover, exclusions, and premium and payment. It is clearly marked as a specimen and
claims no regulator, registration number or signature. The file is named after the policy, for example
`Bright Spell policy DEMO-WB-001.pdf`.

<img src="docs/screenshots/09-policy-pdf.png" alt="The printed policy schedule" width="520" />

### On a phone

Each step is a single column on narrow screens, and Demo controls shrinks to a small round button.

<p>
  <img src="docs/screenshots/mobile-question.jpg" alt="A question step on a phone" width="32%" />
  <img src="docs/screenshots/mobile-price.jpg" alt="The revised price on a phone" width="32%" />
  <img src="docs/screenshots/mobile-covered.jpg" alt="The confirmation on a phone" width="32%" />
</p>

## Running it

Built and tested with Node 22. The app needs the Bright Spell demo API, which simulates rating, payment and policy issue.
It lives in `backend/` of the main project, or in the separate `bright-spell-insurance-backend` repository.

```bash
# The API, in its own folder: http://localhost:4100
npm install && npm run dev

# This app: http://localhost:3100
npm install && npm run dev
```

| Variable              | Default                 | What it does                                                    |
| --------------------- | ----------------------- | --------------------------------------------------------------- |
| `NEXT_PUBLIC_API_URL` | `http://localhost:4100` | Where the demo API is                                           |
| `NEXT_PUBLIC_THEME`   | `brightSpell`           | Set to `corgi` to use the Corgi design kit instead (no weather) |

## Trying it out

- **Demo controls** (bottom right) fill each step with the story's answers, and can make the next call fail.
- **Correcting answers:** on the quote page, **Change your answers** edits any detail about the business.
- **Unsupported employee counts:** instant prices exist for 2 and 4 employees only. Try 3 to see the "our team can
  quote this for you" message, which appears instead of an error.
- **Test cards:** `4242 4242 4242 4242` succeeds and `4000 0000 0000 0002` is declined. Use any future expiry and any
  3-digit security code.
- **Failures on demand:** add `?fail=quote`, `?fail=recalc` or `?fail=payment` to any URL (comma-separate several) to
  make the next call fail and see how the journey recovers.
- **Start over:** add `?reset=1` to any URL.

Answers are kept in the browser between visits, so a reload or a return visit resumes where you left off.

## Scripts

| Command                | What it does                                                                      |
| ---------------------- | --------------------------------------------------------------------------------- |
| `npm run dev`          | Development server on port 3100                                                   |
| `npm run build`        | Production build                                                                  |
| `npm start`            | Serve the production build on port 3100                                           |
| `npm test`             | Unit tests (Vitest): the journey reducer and the chart's weather                  |
| `npm run test:e2e`     | Browser tests (Playwright), on desktop and mobile                                 |
| `npm run typecheck`    | TypeScript check                                                                  |
| `npm run lint`         | ESLint                                                                            |
| `npm run format`       | Prettier                                                                          |
| `npm run sky:render`   | Re-render the sky's clouds, rainbows and lightning to WebP after changing the art |
| `npm run icons:render` | Re-render the favicons from the umbrella mark                                     |

The browser tests start the API and the app if they aren't already running. They expect the API in a sibling folder
named `backend/`, as in the main project.

## How it's built

Next.js (App Router), React, TypeScript, Tailwind CSS v4, three.js for the pressure chart and Zod for validating
answers.

```
src/
  app/          One folder per step: quote/* for the questions and the price, buy/* for accepting and paying
  components/   The page shell, the sky, the pressure chart, the policy schedule and shared UI
  diorama/      The pressure chart's 3D scene, and the weather it shows at each step
  journey/      Journey state: reducer, schemas, selectors and storage between visits
  services/     Calls to the demo API; the only place that would change for real providers
  demo/         Demo controls: fill a step, arm a failure
  theme/        Brand switch, design tokens and the sky for each step
  data/         Sample cover limits and dates
e2e/            Playwright tests of the whole story
scripts/        Renderers for the sky artwork and favicons
docs/           Screenshots for this README, and the original designs
```

## Designs

The original design boards are in [docs/designs](docs/designs), with all of them in one file in
[00 All designs.pdf](docs/designs/00%20All%20designs.pdf).

| Board                                                                         | Board                                                                             |
| ----------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| [01 Brand board](docs/designs/01%20Brand%20board.png)                         | [08 Payment](docs/designs/08%20Payment.png)                                       |
| [02 The newspaper feel](docs/designs/02%20The%20newspaper%20feel.png)         | [09 Covered](docs/designs/09%20Covered.png)                                       |
| [03 Welcome](docs/designs/03%20Welcome.png)                                   | [10 Branch A: Referred](docs/designs/10%20Branch%20A%20-%20Referred.png)          |
| [04 Question](docs/designs/04%20Question.png)                                 | [11 Branch B: No quote](docs/designs/11%20Branch%20B%20-%20No%20quote.png)        |
| [05 Choose your cover](docs/designs/05%20Choose%20your%20cover.png)           | [12 Brighten your forecast](docs/designs/12%20Brighten%20your%20forecast.png)     |
| [06 Your price](docs/designs/06%20Your%20price.png)                           | [13 How your price compares](docs/designs/13%20How%20your%20price%20compares.png) |
| [07 Proofread your answers](docs/designs/07%20Proofread%20your%20answers.png) |                                                                                   |
