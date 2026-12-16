# I1 fish base-price proposal

**Status:** Owner approved option A on 2026-12-16. Its implementation is in a separate PR; C1 and direct shop sales use the new table after that PR merges.

## Approved 1★ base prices

| Item ID | Fish | Rarity | Base price |
| :--- | :--- | :--- | ---: |
| `fish.silver-barb` | ปลาตะเพียนขาว | Common | 3 |
| `fish.mullet` | ปลากระบอก | Common | 4 |
| `fish.climbing-perch` | ปลากระดี่ | Common | 3 |
| `fish.pomfret` | ปลากะพงขาว | Common | 4 |
| `fish.snakeskin-gourami` | ปลาสลิด | Common | 3 |
| `fish.clown-knifefish` | ปลาหมอ | Common | 3 |
| `fish.nile-tilapia` | ปลานิล | Uncommon | 5 |
| `fish.sailfish` | ปลาอินทรี | Uncommon | 7 |
| `fish.fourfinger-threadfin` | ปลาจาระเม็ด | Uncommon | 7 |
| `fish.yellow-catfish` | ปลากดเหลือง | Uncommon | 5 |
| `fish.barramundi` | ปลากุเลา | Uncommon | 7 |
| `fish.striped-pangasius` | ปลาสวาย | Uncommon | 6 |
| `fish.hampala-barb` | ปลากราย | Rare | 9 |
| `fish.king-mackerel` | ปลากระโทงร่ม | Rare | 12 |
| `fish.three-spot-gourami` | ปลากระสูบขีด | Rare | 10 |
| `fish.grouper` | ปลากะรัง | Rare | 12 |

These are 1★ base prices before star, freshness, and market modifiers. Option A is a conservative playtest baseline, not a forever lock; options B and C were not selected.

## Reference check

The reference games use different clock models and currencies. Their values are **ratios/context only**, not conversions into our gold.

| Game (clock model) | Verified fish/crop values | Relative reference | Verification |
| :--- | :--- | :--- | :--- |
| Stardew Valley (time pauses outside play) | Anchovy `30g`, Sardine `40g`, Catfish `200g`, Ice Pip `500g`; Parsnip sells `35g` after `4` in-game days | Anchovy is `0.86×` a basic crop; Ice Pip is `14.3×` it. The game-day/crop time does not directly map to our real-time cycle. | ✅ [Fish](https://stardewvalleywiki.com/Fish) · ✅ [Parsnip](https://stardewvalleywiki.com/Parsnip) |
| Palia (persistent online world) | Common Bahari Pike `100` gold; Common Alligator Gar `95` gold; Epic Ancient Fish `1,220` gold | Epic is `12.2–12.8×` these Common fish. Use as a tier-spread reference only. | ✅ [Bahari Pike](https://paliawiki.org/-/Bahari_Pike) · ✅ [Alligator Gar](https://paliawiki.org/-/Alligator_Gar) · ✅ [Ancient Fish](https://paliawiki.org/-/Ancient_Fish) |
| Animal Crossing: New Horizons (real-time 1:1 clock) | Pale Chub `200` Bells, Crucian Carp `160`, Koi `4,000`, Golden Trout `15,000` | Golden Trout is `75–93.75×` those low-value fish; this is a high-gate extreme, not a direct rarity mapping. Bells are not convertible to our gold. | ✅ [Nookipedia fish list](https://nookipedia.com/wiki/Fish/New_Horizons) |

## Convert to our scale

Our locked baseline is a 30-gold fast crop with a 10-gold seed and `30` real minutes to grow. A 16-slot planting block, if fully cycled, yields `320g` net per 30 minutes (`10.7g/min`) before labor, watering constraints, and market slippage. This is a planning ceiling, not a measured playtest result. A fishing round targets `20–45` seconds but can fail.

| Reference relation | Ratio in reference game | If that ratio were mapped to our scale | Approved A |
| :--- | ---: | ---: | ---: |
| Stardew Anchovy / Parsnip | `30 / 35 = 0.86×` | `25.7g` per common fish, using our `30g` crop | `3.33g` common mean |
| Stardew Ice Pip / Parsnip | `500 / 35 = 14.3×` | `428.6g` per equivalent rare catch | `10.75g` rare mean |
| Palia Ancient Fish / common Bahari Pike | `1,220 / 100 = 12.2×` | `40.7g` per rare catch, using our `3.33g` common mean | `10.75g` rare mean |
| Animal Crossing Golden Trout / Pale Chub | `15,000 / 200 = 75×` | `250g` per gated catch, using our `3.33g` common mean | `10.75g` rare mean |

These are relative-ratio mappings only. Option A compresses rarity premiums because fishing is repeatable and has no bait/Stamina cost in this slice; fish income also enters C1's market slippage.

| Option | Per-fish table | Expected base value per catch* | Expected gross/minute at 20–45s/catch | Main tradeoff |
| :--- | :--- | ---: | ---: | :--- |
| **A. Conservative ⭐ — approved** | Table above | `4.69g` | `6.3–14.1g` | Compresses the premium for our repeatable, zero-input slice; lowest risk to free-resource income. |
| B. Moderate — not selected | Multiply every proposed value by `1.5`, rounding `.5` upward | `7.38g` | `9.8–22.1g` | More rewarding for active fishing, but can exceed a continuously cycled full starting farm before catch failures and market slippage. |
| C. Premium — not selected | Multiply every proposed value by `2` | `9.38g` | `12.5–28.1g` | Strongest activity reward, with highest risk that zero-input fishing dominates crop income and increases `C5`/alt-account farmable income. |

*Assumes the proposed rarity probabilities and a pool containing Common, Uncommon, and Rare. Zones without all tiers produce a different mean. The per-minute estimate ignores missed hooks, line breaks, quality stars, freshness, and market pressure.

## Cross-domain impact and exploit check

- **Dependencies:** `I1` catch/failure rate and playtime; `C1` price floor, integral slippage, and `40,000g` market depth; `B4` freshness and Shipping Bin; `C4` Silo collateral valuation; `B5/I4` recipes and processing margins; `C5` basic-income fallback; `Q4` productive-Stamina/alt-account guardrails.
- **Frequent vs. occasional play:** at `20–45s` per round, a frequent player can attempt roughly `1.3–3` rounds/minute; a player fishing only one minute/day gets far fewer attempts. This is intentional active-play reward, but the prices do not include an approved stamina or bait cost.
- **Abuse surface:** fishing has no farm-plot or seed input; repeated casts could become a zero-input money loop. Existing C1 slippage lowers repeated supply, but is not an hourly earning cap. Review catches/hour, completion/failure rates, and income by zone during playtests.
- **Implementation:** prices live in `BALANCE.fish.baseSellPrice`; direct shop sales and C1 share the same base table, while fish use the `wildAndFish` market category.

**Decision (2026-12-16):** The owner selected option A as the 1★ base-price table. It remains tunable after playtests; options B and C were not selected.
