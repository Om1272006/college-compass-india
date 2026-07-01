## Problem

Aap ERP me `Website Content → Homepage Content` link nahi dekh pa rahe. Code me link register hai (`/erp/site-content`, sidebar me "Homepage Content" entry, role check `super_admin` include) — lekin aapke current viewport (920px width) par sidebar `lg:flex` (≥1024px) hone ki wajah se **desktop sidebar hidden** hai. Aap sirf hamburger button dabane par hi mobile drawer me pura menu dekh sakte hain, isliye "kuch nahi dikh raha" jaisa lag raha hai.

Doosri baat — "Website Content" section sidebar me sabse neeche hai, is wajah se scroll kiye bina bhi easily miss ho jata hai.

## Fix Plan

1. **Sidebar breakpoint lower karo** — `src/components/erp/ERPSidebar.tsx` me `hidden lg:flex` ko `hidden md:flex` kar do (aur mobile drawer ko `lg:hidden` → `md:hidden`). Isse 768px+ par sidebar hamesha visible rahega, aapke 920px viewport par bhi dikhega.

2. **ERP Dashboard par quick-access card add karo** — `src/pages/erp/ERPDashboard.tsx` me admin ke liye ek "Website Content" section (cards) add karenge jo direct `/erp/site-content`, `/erp/blogs`, `/erp/testimonials`, `/erp/banners` par le jaye. Isse sidebar dhoondhne ki zaroorat nahi.

3. **Verify** — Playwright se super_admin session inject karke `/erp` open karenge, screenshot lenge, confirm karenge ki:
   - Sidebar me "Website Content → Homepage Content" dikh raha hai.
   - `/erp/site-content` khulta hai aur save/preview kaam karta hai.

Koi backend/DB change nahi chahiye — sirf frontend visibility fix.