<div align="center">

# ShopifyCRMDash — WhatsApp CRM for Shopify

### Turn WhatsApp Web into a full Shopify customer support & CRM workspace — without ever opening the Shopify admin.

[![Manifest V3](https://img.shields.io/badge/Chrome-Manifest%20V3-4285F4?logo=googlechrome&logoColor=white)](https://developer.chrome.com/docs/extensions/develop/migrate)
[![Shopify Admin API](https://img.shields.io/badge/Shopify-Admin%20API-96BF48?logo=shopify&logoColor=white)](https://shopify.dev/docs/api/admin)
[![WhatsApp Web](https://img.shields.io/badge/WhatsApp-Web-25D366?logo=whatsapp&logoColor=white)](https://web.whatsapp.com)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Version](https://img.shields.io/badge/version-1.1.0-blue.svg)](manifest.json)

**WhatsApp CRM for Shopify** · **Shopify customer support on WhatsApp Web** · **Customer Intelligence Chrome Extension**

</div>

---

## What is ShopifyCRMDash?

**ShopifyCRMDash** is a free, open-source **Chrome extension** that injects a complete **CRM and Customer Intelligence dashboard directly into WhatsApp Web**, connected live to your **Shopify** store.

When a customer messages your business on WhatsApp, ShopifyCRMDash automatically detects their phone number, looks them up in Shopify, and instantly tells you **whether they are a customer of your store** — then lets your customer care team act on it. Order history, customer notes, tags, gift cards, store credit, discounts and draft orders are all one click away, **right next to the conversation**.

Your support agents get the full power of a **Shopify CRM** without ever logging into the Shopify backend. Less context switching, faster replies, happier customers.

> **In one line:** the missing bridge between **WhatsApp customer service** and **Shopify** — a CRM your team already knows how to use, because it lives inside the chat.

---

## ✨ Key Features

### 🔎 Automatic customer detection
- Reads the active WhatsApp Web contact and matches it against your Shopify customers in real time.
- Robust multi-strategy phone extraction (works even when the contact has a saved name).
- Instantly shows **"known customer"** vs **"new lead"** so agents know who they're talking to.

### 👤 360° customer profile, inside the chat
- Full **order history** with fulfillment & financial status.
- **Customer notes** and **tags** — read and update without leaving WhatsApp.
- **Gift cards** and **store credit** balances at a glance.
- Lifetime spend and key contact details.

### ⚡ Customer-care actions (no Shopify backend needed)
- Create **draft orders** straight from the conversation.
- Generate **discount codes** (percentage, fixed amount, free shipping).
- Check **product inventory** and search the catalog / collections.
- Add notes and update tags to keep the CRM clean.

### 📈 Customer Intelligence
- **RFM score**, **Lifetime Value (LTV)** and **churn risk** indicators per customer.
- Global KPI dashboard (total customers, acquisition metrics) in a dedicated side panel.
- Charts powered by Chart.js for at-a-glance trends.

### 🔐 Security first (NSA-grade)
- Credentials encrypted at rest with **AES-GCM (256-bit)** and PBKDF2 key derivation.
- Strict **PII redaction** in logs (emails & phone numbers never leak).
- Talks **directly** to the Shopify Admin API from your browser — **no third-party server**, your data never passes through us.

---

## 🚀 How it works

```
WhatsApp Web  ──▶  ShopifyCRMDash (Chrome Extension)  ──▶  Shopify Admin API
   contact            detect phone → enrich profile         your store data
```

1. **Open WhatsApp Web.** The extension injects a clean, glassmorphic CRM sidebar.
2. **Select a chat.** ShopifyCRMDash detects the number and queries your Shopify store.
3. **See & act.** Customer profile, orders and intelligence appear instantly — run actions in one click.

---

## 📦 Installation

This is an unpacked Chrome extension (Manifest V3). It works on any Chromium-based browser (Chrome, Edge, Brave, Arc).

1. Download or clone this repository:
   ```bash
   git clone https://github.com/uppifyagency/shopify-whatsapp-crm.git
   ```
2. Open `chrome://extensions` in your browser.
3. Enable **Developer mode** (top-right toggle).
4. Click **Load unpacked** and select the project folder.
5. Pin the **ShopifyCRMDash** icon to your toolbar.

---

## ⚙️ Configuration — connect your Shopify store

ShopifyCRMDash connects through a **custom app** you create inside your own Shopify store. You stay in full control of the access scopes, and the token never leaves your browser.

### 1. Create a custom app in Shopify
1. Go to **Shopify Admin → Settings → Apps and sales channels**.
2. Click **Develop apps → Create an app**.
3. Under **Configuration → Admin API integration**, enable these scopes:
   - `read_customers`
   - `read_orders`
   - `read_products`
4. Click **Install app** and copy your credentials (**Client ID** and **Client Secret / Admin API access token**).

### 2. Configure the extension
1. Right-click the ShopifyCRMDash icon → **Options** (or open the extension's options page).
2. Enter:
   - **Store** — your domain, e.g. `your-store.myshopify.com`
   - **Client ID**
   - **Client Secret**
3. Click **Test connection**, then **Save**. You're ready.

> 💡 Want to explore the UI without connecting a store? Enable **Mockup Mode** in the options to load sample data.

---

## 🧱 Tech stack

| Area | Stack |
|------|-------|
| Platform | Chrome Extension — **Manifest V3** |
| Background | Service Worker (ES modules) |
| Injection | Content script on `web.whatsapp.com` |
| Data source | **Shopify Admin API** (`2024-01`) via OAuth client-credentials |
| Crypto | Web Crypto API — AES-GCM 256-bit, PBKDF2 |
| Charts | Chart.js |
| UI | Vanilla JS + CSS (glassmorphism), side panel API |

No frameworks, no build step, no external backend — just load and run.

---

## 🗺️ Roadmap

- [ ] Replace mocked RFM / LTV / churn with live calculations from real order history.
- [ ] Aggregated Shopify reports endpoint for global analytics & CPA.
- [ ] Real time-series charts in the global monitoring panel.
- [ ] Multi-language UI (currently Italian + English).
- [ ] Chrome Web Store release.

See [`docs/project_review_v1.md`](docs/project_review_v1.md) for the detailed implementation status.

---

## 🤝 Contributing

Contributions, issues and feature requests are welcome. Feel free to open an issue or submit a pull request.

1. Fork the repo
2. Create your branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes
4. Open a Pull Request

---

## 📄 License

Distributed under the **MIT License**. See [`LICENSE`](LICENSE) for details.

---

## 👤 Author

**Vlad Vrinceanu**
📧 [email.vlad.vrinceanu@gmail.com](mailto:email.vlad.vrinceanu@gmail.com)
🔗 [github.com/uppifyagency](https://github.com/uppifyagency)

---

<div align="center">

### ⭐ If ShopifyCRMDash helps your team, give it a star — it helps others find it!

<sub>Keywords: WhatsApp CRM for Shopify · Shopify customer support · WhatsApp customer service · Shopify CRM Chrome extension · WhatsApp Web Shopify integration · ecommerce customer care</sub>

</div>
