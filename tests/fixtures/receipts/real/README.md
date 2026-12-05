# Real test receipts

The PRD's F3 gate is real receipts: "top match right on 7 of 10 lines on 5 test receipts".
Add each one as two files with the same name:

- `tesco-2026-12-05.jpg` (or .png): the photo.
- `tesco-2026-12-05.json`: what is on it, with the right Árfigyelő EAN per line:

```json
{
  "id": "tesco-2026-12-05",
  "image": "real/tesco-2026-12-05.jpg",
  "store": "Tesco Hipermarket Budaörs",
  "lines": [
    { "rawName": "MIZO TEJFOL 20% 330G", "productName": "", "quantity": 1, "unitPrice": 649, "lineTotal": 649, "category": "groceries", "expectedEan": "5998200410105" },
    { "rawName": "BETETDIJ", "productName": "", "quantity": 1, "unitPrice": 50, "lineTotal": 50, "category": "other", "expectedEan": null }
  ]
}
```

- `rawName` exactly as printed. `expectedEan`: look the product up in the Árfigyelő table (EAN on the pack's barcode); `null` for lines that are not a product in Árfigyelő (deposits, discounts, bakery items without EAN).
- `npm run eval:match` picks them up and reports them as the "real" set. With a key and a running server, `npm run eval:match -- --full http://localhost:3000` reads the photos too.
