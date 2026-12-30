# Used Bike Price Estimator

Enter a used two-wheeler's details and get a fair value, a dealer buying price and a dealer selling price, with every rupee of the calculation shown. Built for the Indian market.

- **Live URL:** https://used-bike-price-estimator.vercel.app
- **Test login:** `demo` / `demo123`

## Run it

Needs Node.js 20 or newer.

```
npm install
npm start
```

Open http://localhost:3000. Run the tests with `npm test`.

| Environment variable | Purpose | Default |
|---|---|---|
| `TOKEN_SECRET` | Signs login tokens. **Required when `NODE_ENV=production`** | Development value |
| `DEMO_USERNAME`, `DEMO_PASSWORD` | Test login | `demo`, `demo123` |
| `PORT` | Server port | `3000` |

### Deploy (Vercel)

1. Push this folder to a GitHub repository.
2. In Vercel, choose **Add New > Project** and import the repository. Keep the default settings.
3. Add a `TOKEN_SECRET` environment variable containing a long random string, then deploy.

Any other Node host also works: build with `npm install`, start with `npm start`, and set `TOKEN_SECRET`.

## Code layout

| Path | Contents |
|---|---|
| `src/pricing/rules.js` | Every number used in pricing |
| `src/pricing/engine.js` | The calculation, as a pure function |
| `src/data/catalog.js` | Makes, models, variants and new prices |
| `src/validation.js` | Input checks |
| `src/auth.js`, `src/app.js` | Login and API routes |
| `public/` | Web page (plain HTML, CSS and JavaScript) |
| `test/` | Pricing and API tests |

## Pricing logic

Start from what the bike costs new today, then apply one adjustment at a time:

```
fair value    = new price x age x km x owners x condition x accident
                x service x demand x registration expiry - insurance cost
selling price = fair value + 5%
buying price  = selling price - preparation - paperwork - dealer margin
```

Adjustments multiply because a second owner costs more rupees on a ₹3 lakh bike than on a ₹30,000 one. Insurance is a fixed amount because the premium does not depend on the bike's value.

- **Fair value:** what two individuals would agree on.
- **Selling price:** what a dealer charges. Buyers pay extra for inspection and warranty.
- **Buying price:** what a dealer pays the owner.

### Factors from the brief

| Factor | Effect | Why |
|---|---|---|
| Make, model, variant | Sets the new price and bike type | The price of a new one limits what a used one can fetch |
| Age | 5% on registration, then 12%, 10%, 9%, 8%, 8% and 7% a year | Value falls fastest early. The rate is scaled by type: cruisers lose value slowly, electric bikes quickly |
| KM driven | +6% to -30% | Compared with the **expected** km for the bike's age and type, so age is not counted twice. The change is 0.6 x the km difference / the km at which that type usually needs major work |
| Owners | 2nd -7%, 3rd -14%, 4th or later -22% | More owners means less certain history and fewer interested buyers |

### Factors I added

| Factor | Effect | Why |
|---|---|---|
| Condition | +4% to -20% | Repairs the buyer will have to pay for |
| Accident history | Minor -7%, major -25% | Frame damage affects safety and resale |
| Service records | Full +2%, none -4% | Evidence that the bike was looked after |
| Model demand | High +5%, low -8% | Popular models sell faster; discontinued ones are harder to maintain |
| Expired insurance | -₹700 to -₹2,800 by engine size | The buyer must renew third-party cover |
| Registration over 15 years | -20% | Needs renewal and a fitness test |

### Worked example

Honda Shine 125 Drum, 4 years old, 36,000 km, one owner, good condition, partial records:

| Step | Value |
|---|---|
| New price | ₹79,000 |
| Age (-34.2%) | ₹51,955 |
| KM: exactly as expected | ₹51,955 |
| High demand (+5%) | ₹54,553 |
| **Fair value, rounded** | **₹54,600** |

### Edge cases

- **Very low km:** an old bike showing under 30% of its expected km gets no bonus without full service records, plus a warning. The odometer may have been altered.
- **Impossible dates:** future dates, years before a model launched, and years after it was discontinued are rejected.
- **Limits:** fair value stays between 8% (scrap) and 95% of the new price.
- **Cheap bikes:** a dealer's fixed costs could push the buying price towards zero, so it never drops below 60% of fair value. The page warns when this reduces the margin.
- **Uncertainty:** the price range widens for old, badly damaged, electric or low-demand bikes and doubtful odometers.

## API

All routes start with `/api/v1`. Except for health and login, send `Authorization: Bearer <token>`.

| Method and route | Purpose |
|---|---|
| `GET /health` | Server check |
| `POST /auth/login` | `{ username, password }` returns `{ token, expiresIn }` |
| `GET /catalog` | Supported bikes |
| `GET /pricing-rules` | The rules behind the price |
| `POST /estimates` | Calculate a price |

Estimate request:

```json
{
  "make": "Honda", "model": "Shine 125", "variant": "Drum",
  "registrationYear": 2022, "registrationMonth": 6,
  "kmDriven": 36000, "owners": 1,
  "condition": "good", "accidentHistory": "none",
  "serviceHistory": "partial", "insurance": "valid"
}
```

Optional: `registrationMonth` (July assumed), `condition` (`good`), `accidentHistory` (`none`), `serviceHistory` (`partial`), `insurance` (`valid`).

The response contains `prices`, `confidence`, `breakdown`, `dealerBreakdown` and `warnings`. The breakdown always adds up exactly to the fair value.

Errors share one shape, and validation reports every problem at once:

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "...", "details": [{ "field": "kmDriven", "message": "..." }] } }
```

Status codes: `400` invalid JSON, `401` not logged in, `404` unknown route, `413` request too large, `422` invalid values.

## Assumptions

- Prices are in rupees and based on ex-showroom price, since road tax and insurance are mostly not recovered on resale.
- **Catalogue prices are approximate, hand-entered figures.** They were not checked against a live source.
- **Percentages are reasoned estimates, not fitted to sales data.** I would calibrate them against real transactions first.
- Bikes are privately registered, unmodified and have clear ownership papers and no outstanding loan.
- Condition and history are as the user reports them.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Rules instead of machine learning | Explainable, and needs no training data | Will not discover patterns by itself |
| Catalogue in code instead of a database | Simple to run and review | Changing a price needs a deployment |
| Independent factors | Each effect is easy to see | Overlaps, such as condition with accident damage, are only approximated |
| Launch years per model, not per variant | Less data to maintain | An older generation is priced against today's version |
| One national price | Fewer inputs | Ignores differences between cities |
| Single demo login, no rate limiting | Enough for a demo | Real use needs user accounts and login limits |

**Next steps:** calibrate with real sales, add city and outstanding-loan inputs, include battery health for electric bikes, and move the catalogue to a database.
