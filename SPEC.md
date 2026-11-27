# SPEC: Vô Danh — Đời Phố Cổ (Nobody: Hanoi Turnaround)

## 1. Objective
Build a grounded, atmospheric 2D side-scrolling life-survival & narrative RPG inspired by *Nobody: The Turnaround* (大多數), localized authentically to **Hanoi Old Quarter (Phố cổ Hà Nội)**.

The player steps into the shoes of **Nguyễn Văn Minh** (22 years old), a young man from the countryside arriving in Hanoi with minimal savings and a crushing **15,000,000 VNĐ** family debt that must be managed and repaid over a **30-day** first chapter while surviving daily expenses, physical fatigue, psychological stress, and moral dilemmas.

### Target Experience & Quality Bar
- **Visual Style:** Gritty, grounded 2D hand-painted realism with nostalgic Hanoi Old Quarter urban atmosphere (weathered yellow lime walls, moss-tiled tube-house roofs, tangled overhead power lines, green wooden shutters, narrow *ngõ nhỏ*, sidewalk iced-tea stalls).
- **Gameplay Loop:** Time-slotted days (Sáng / Trưa / Chiều / Tối / Đêm), 2D street walking with interactive shops/job sites, skill-based job minigames, survival stats balance, NPC storylines, random city events, and multiple endings.
- **Modular Quality Control:** Every module (`M0` → `M6`) has independent automated unit tests and a browser/visual verification gate before progressing.

---

## 2. Locked Assumptions
1. **Runtime:** Web application (`HTML5 + CSS + Vanilla JS + Canvas`), running smoothly at 60 FPS in desktop browsers and directly testable locally (`node server.js` or `index.html`).
2. **Perspective:** 2D side-scrolling street map divided into connected Hanoi Old Quarter zones (`Ngõ Trọ` → `Mặt Phố Cổ & Trà Đá` → `Công Trường` → `Chợ Đồng Xuân / Bến Xe`).
3. **Scope (Chapter 1 — "Vòng Xoáy Nợ Nần", 30 Days):** Complete 30-day survival & debt-repayment campaign with weekly debt installments, progression from manual labor to skilled work, and 4 distinct endings.
4. **Language:** Vietnamese UI, authentic northern Vietnamese street dialogue, VNĐ currency (`k` / `tr`).

---

## 3. Capability Map & Build Order

| Module ID | Responsibility | Depends On | Quality Gate (Verify Before Next) |
|---|---|---|---|
| `M0-benchmark` | `SPEC.md`, Hanoi Old Quarter street benchmark art, Protagonist character sheet | — | Visual review of street mood + character authenticity |
| `M1-core-sim` | Day/Time clock, player stats (`money`, `stamina`, `mood`, `hunger`, `health`, `debt`, `skills`), weekly debt checks, Save/Load (`localStorage`) | `M0-benchmark` | Node unit tests passing for stat clamping, fatigue/depression game-over, weekly debt math, save/load roundtrip |
| `M2-hanoi-world` | 4 connected Hanoi street zones with painted 2D parallax layers, protagonist walk/idle animation, building entrances & map transitions | `M1-core-sim` | Browser verification: 60 FPS smooth walking left/right across all 4 zones, zero clipping, crisp art alignment |
| `M3-jobs-minigames` | 5 tiered jobs (`Nhặt ve chai`, `Phát tờ rơi`, `Phụ hồ công trường`, `Chạy Shipper`, `Thợ sửa xe`) + interactive minigames | `M1-core-sim` | Unit tests + browser playtest of each minigame (scoring, stamina cost, skill XP, no softlocks) |
| `M4-life-economy` | Street meals (`Cơm bình dân`, `Bánh mì`, `Trà đá`), lodging tiers (`Giường tầng ổ chuột` → `Phòng trọ khép kín`), clinic/pharmacy, vocational training | `M1-core-sim` | Simulation balance test proving a careful player can survive & clear 15M debt in 30 days without exploits |
| `M5-story-npcs` | Core NPCs (`Bà Lan Chủ Trọ`, `Chú Hùng Trà Đá`, `Cai Thầu Tuấn`, `Tay Đòi Nợ`, `Em Gái Mai`), 30-day story beats, random events, 4 endings | `M1-core-sim`, `M2-hanoi-world` | Automated branching tests + browser verification of dialog choices and ending screens |
| `M6-audio-polish` | Ambient Hanoi street soundscape (cicadas, distant motorbikes, street vendors, acoustic guitar/bamboo flute), UX polish, full QA | All modules | End-to-end multi-day browser playthrough, 0 console errors, responsive UI |

**Build Order:** `M0-benchmark` → `M1-core-sim` → `M2-hanoi-world` → `M3-jobs-minigames` & `M4-life-economy` → `M5-story-npcs` → `M6-audio-polish`

---

## 4. Core Simulation Design (`M1` Preview)
- **Daily Clock:** Each day runs from `06:00` to `24:00` (`4` main 4-hour blocks + evening rest). Working consumes `1` time block + Stamina + Hunger.
- **Primary Stats (`0–100` except Money/Debt):**
  - **Tiền mặt (`money`):** Starts at `350,000đ`.
  - **Nợ gia đình (`debt`):** Starts at `15,000,000đ` (weekly minimum interest/installment due every Day 7, 14, 21, and full payoff check on Day 30).
  - **Thể lực (`stamina`):** Depleted by manual work; restored by sleep & food. Hitting `0` risks fainting (hospital fee + lost day).
  - **Tinh thần (`mood`):** Drops from harsh rejections, low-tier slums, debt threats, or skipping relaxation; hitting `0` triggers severe burnout/depression ending.
  - **Sức khỏe (`health`):** Drops if working while exhausted/hungry or sleeping outdoors; healed at *Trạm Xá / Nhà Thuốc*.
  - **Độ no (`hunger`):** Drops across time blocks; eating *Cơm bụi / Bánh mì* restores it.
- **Skills (`0–100`):** `Thể chất` (Physical), `Giao tiếp` (Social), `Kỹ thuật` (Craft/Repair), `Vận hành` (Driving/Logistics). Higher levels unlock better-paying jobs and lower injury risk.

---

## 5. Hanoi Old Quarter Art Style Bible
- **Color Palette:**
  - Sun-bleached & rain-stained mustard yellow walls (`#b8934b`, `#7d6131`)
  - Mossy dark terracotta roof tiles (`#5a3126`, `#4a5a3a`)
  - Oxidized teal-green wooden shutters (`#2b5446`)
  - Warm tungsten bulb / neon glow against twilight slate-blue sky (`#1b2333` → `#3a3240`)
- **Signature Props:** Concrete utility poles wrapped in tangled black cables, hand-painted signage (`TRÀ ĐÁ`, `CƠM BÌNH DÂN`, `SỬA XE`), blue plastic stools, cracked concrete sidewalks, battered *Wave/Dream*-style motorbikes, metal roll-up doors.
- **Protagonist Silhouette:** Lean 22-year-old Vietnamese youth, tired yet determined eyes, messy dark hair, faded olive/grey utility jacket over plain undershirt, dark work trousers, dusty canvas shoes.

---

## 6. Project Structure & Commands
```text
nobody-hanoi/
  SPEC.md               # Source-of-truth specification
  index.html            # Main game shell
  styles.css            # Gritty realistic UI theme
  server.js             # Local static test server (port 4175)
  assets/               # Hand-painted Hanoi scenes & character art
  js/
    core/               # M1 simulation state, clock, economy, save/load
    world/              # M2 street renderer, camera, character movement
    jobs/               # M3 minigames
    story/              # M5 events, NPCs, dialogues, endings
    audio.js            # M6 Web Audio ambient & SFX
  tests/                # Automated Node unit & balance tests
```
- **Test Command:** `node --test "C:\Users\ADMIN\.gemini\antigravity\scratch\nobody-hanoi\tests\*.test.js"`
- **Local Server:** `node "C:\Users\ADMIN\.gemini\antigravity\scratch\nobody-hanoi\server.js"` (`http://127.0.0.1:4175`)

---

## 7. Boundaries
- **Always do:** Run automated tests after every module change; visually verify new scenes/art with `read_file` and browser QA before advancing to the next module.
- **Ask first:** Changing core scope beyond 30-day Chapter 1 or adding external third-party backend dependencies.
- **Never do:** Skip quality gates between modules, invent unverified assets, or leave blocking softlocks in economy/story loops.
