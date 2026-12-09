# BuraqX Free Receipt & Invoice Maker 🧾

A **free, offline, no-login receipt & invoice maker** for restaurants and retail.
Make professional **80mm / 58mm thermal receipts** and **A4 invoices** in your
browser — pick your country's tax (VAT / GST / Sales Tax) or enter it manually,
add your logo and business details, and print to any thermal printer.

### 👉 Live app: **https://buraqxpos.github.io/buraqx-receipt-maker**

Built by **[BuraqX POS](https://buraqx.com/pos)** — a modern restaurant & retail
point-of-sale that's offline-first, a one-time licence with **no monthly fees**,
running live across a 12-branch group.

---

## Features

- 🧾 **Thermal receipts** — 80mm & 58mm, formatted for real roll printers
- 📄 **A4 invoices** — clean layout, print or save as PDF
- 🌍 **Any country's tax** — 39 presets (VAT, GST, Sales Tax, TVA, IVA…) or type your own rate
- 🏪 **Your branding** — logo, address, phone, tax/TRN number, custom footer
- ➕ Line items with **discount** (percent / flat) and **service charge**
- 📊 **Food cost calculator** — price menu items by target margin
- 🔌 **Works offline** — installable PWA, zero backend
- 🔒 **Private** — everything stays in your browser. No sign-up, no tracking, no server

## How the free tool works

Your **business profile and tax settings are saved** in your browser
(`localStorage`). **Line items reset when you refresh** — this is a quick maker,
not a full POS.

Want to **save your menu & stock**, run **fully offline on a terminal**, with
**Kitchen Display (KDS)**, auto-cut, cash drawer, inventory and multi-branch
reports? That's the full product 👉 **[BuraqX POS](https://buraqx.com/pos)**
(own it with a one-time licence — no monthly fees).

## Run locally

It's a static site — no build step:

```bash
# any static server works, e.g.
npx serve .
# or just open index.html in a browser
```

## Tech

Plain HTML, CSS and vanilla JavaScript. No frameworks, no dependencies, no
tracking. Deployed free on GitHub Pages.

## About

Made by [BuraqX](https://buraqx.com) — the technology brand of **Proxima Global
Ventures FZC** (UAE Free Zone). We build [restaurant & retail POS](https://buraqx.com/pos),
custom software, apps and automation.

## License & attribution

Licensed under the **[BuraqX Attribution License](LICENSE)** (based on MIT) —
free to use, fork, adapt and even sell.

**One condition:** keep the visible **"Powered by BuraqX POS"** credit (linking
to <https://buraqx.com/pos>) in the receipts, invoices and page footer. It's
already in the code — please don't remove it. That's the only "payment" for a
free tool. 🤝
