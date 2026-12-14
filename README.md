# ShopLedger

ShopLedger is a Node.js and Express shop desk for billing, GST invoices, inventory and Khata credit. This project builds on the [ShopLedger workshop starter](https://github.com/JayanGupta/ShopLedger) for Build with Codex by GeeksforGeeks and OpenAI.

## Run locally

Use Node.js 22 or 24 LTS with npm. In a fresh clone, run these commands from the project root. The first command creates a working database from synthetic demo data and refuses to overwrite an existing database.

```sh
node -e "const fs = require('node:fs'); fs.copyFileSync('data/demo.json', 'data/db.json', fs.constants.COPYFILE_EXCL)"
npm ci
npm test
npm start
```

Open [localhost:3000](http://localhost:3000). Set `PORT` to change the port. For later runs, use `npm start`. The 21 tests also run with `node --test` without a database.

## Try the three fixes

| Ticket | What to try | Expected result |
| --- | --- | --- |
| 1 · GST and coupons | Sell two bags of rice and two jars of ghee with SAVE10. Open the invoice. | The ₹2,240 subtotal gets a ₹150 discount before 5% and 12% GST. Tax is ₹167.20 and the total is ₹2,257.20. |
| 2 · Order history and Khata | Filter for 15 March 2022, then record a ₹500 payment for Demo Customer. | The inclusive range finds order 1001. The opening demo receivable falls from ₹604.80 to ₹104.80. History sorts newest first. |
| 3 · Inventory | Sell the last available box of tea and cancel the sale. | Stock goes from 4 to 3 and back to 4. Three boxes stay reserved. Repeating cancellation cannot add stock again. |

Codex helped trace the order flow, characterize each defect, write failing regression tests and verify the fixes in isolated copies. See the [tests](test/) and [architecture diagram](docs/architecture.svg).

![ShopLedger order and invoice flow](docs/architecture.svg)

## Local demo boundaries

The app rewrites a local JSON file and has no general user authentication. Keep it on a trusted local network and use synthetic data. Git ignores the working database. Admin export is disabled unless `SHOPLEDGER_ADMIN_KEY` is set. The export endpoint uses a query parameter, which can appear in logs.

Reprints use current tax and coupon settings. The fixes do not repair previously corrupted records. The order route still converts some invalid quantities to one before inventory validation.
