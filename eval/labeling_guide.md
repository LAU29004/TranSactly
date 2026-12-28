# CentFluence Categorization Evaluation: Labeling Guide

This guide establishes explicit rules for resolving ambiguous transaction categorization cases.
Only categories from the system's canonical category list are valid:
`Food`, `Shopping`, `Travel`, `Entertainment`, `Income`, `Transfer`, `Bills`, `Education`, `Healthcare`, `Utilities`, `Home Improvement`, and `Others`.

---

## 1. Ambiguity Resolution Rules (One Line Per Rule)

- **Streaming vs. Entertainment**: All digital video and music streaming services (Netflix, Spotify, Prime Video, Hotstar, SonyLIV, YouTube Premium, Apple Music) map strictly to `Entertainment`.
- **Transfers In/Out vs. Income/Expenses**: P2P transfers to/from individuals (via UPI, PhonePe, GPay) and inter-account transfers map to `Transfer`, regardless of credit or debit direction.
- **Income Types**: All employer salaries, freelance client payments, dividends, interest credits, tax refunds, stipends, and bonuses map to `Income` (direction: credit).
- **Utilities vs. Bills**: Recurring telecom, mobile pre/postpaid recharges, broadband/fiber internet, and DTH/cable services map to `Utilities`; municipal power, piped gas, water tax, cylinder refills (LPG), and municipal property taxes map to `Bills`.
- **Utilities vs. Subscriptions**: DTH TV (Tata Play, Dish TV) and broadband plans are categorized under `Utilities` per production keywords, not `Entertainment`.
- **Taxes, Fines, and Govt Services**: Municipal property taxes map to `Bills`; government fines, traffic challans, and legal stamp duty registrations map to `Others`.
- **Education Fees**: University tuition, semester fees, online course certifications (Coursera, Udemy, EdX), coaching institutes (Allen), and exam registration fees (British Council IELTS) map to `Education`.
- **Healthcare & Medical**: All hospital admissions, doctor consultations, dental clinics, diagnostic labs (Dr Lal, Metropolis), and chemist/pharmacy purchases (Apollo, MedPlus, 1mg, Netmeds) map to `Healthcare`.
- **Home Improvement**: Construction materials, hardware, sanitaryware, wall paint, floor tiles, plumbing pipes, electrical fixtures, and furniture stores (IKEA, Godrej, Pepperfry) map to `Home Improvement`, not `Shopping`.
- **Shopping vs. Groceries**: Since `Groceries` is not in the system's canonical 12-category set, supermarkets, hypermarkets (DMart, Mahalaxmi Super), e-commerce portals, and retail clothing map to `Shopping`.
- **Miscellaneous / Uncategorized Services**: Standalone personal/urban services (car wash, dry cleaning, locksmith, pet grooming, xerox/printing, courier, parking, charity donations) map to `Others`.

---

## 2. Merchants & Edge Cases Flagged as Unsure

1. **`Property Tax Bill` vs. `Govt Stamp Duty`**:
   - `Property Tax Bill`: Suggested as `Bills` because production treats regular municipal tax bills alongside water/electricity utilities.
   - `Govt Stamp Duty`: Suggested as `Others` because it is an ad-hoc legal/governmental transactional fee rather than a recurring bill.
2. **`Indane LPG Cylinder` & `HP Gas Utility` vs. `Adani Gas / Mahanagar Gas`**:
   - Both are placed under `Bills` (fuel/gas utility), matching production `KEYWORD_CATEGORIES["Utilities"] = ["gas", ...]` and `CATEGORY_CONTEXTS["Bills"] = ["gas", "utility", ...]`.
3. **`Tata Play DTH` & `Dish TV Recharge` vs. `Entertainment`**:
   - Suggested as `Utilities` because production keywords explicitly include `"dth"` under `Utilities` and `recharge` under `Bills/Utilities`.
4. **`IKEA India`, `Pepperfry Furniture`, `Godrej Interio` vs. `Shopping`**:
   - Suggested as `Home Improvement` because production `KEYWORD_CATEGORIES["Home Improvement"]` explicitly includes `"furniture"`, `"interior"`, `"decor"`.
5. **`Tax Refund` (Credit)**:
   - Suggested as `Income` because in production all credits default to `Income` (`if transaction_type == "credit": return "Income"`), though economically it is a tax reimbursement.
6. **`Amit Patil`, `Anjali Verma`, `Pooja Mehta` (Credit Transfers)**:
   - Suggested as `Transfer` because they are P2P transfers from friends/individuals, even though credit transactions otherwise default to `Income` if rule 1 runs first.

