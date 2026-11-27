# SPEC: Vô Danh — Đời Phố Cổ (Nobody: Hanoi Turnaround)

## 1. Objective
Build a grounded, atmospheric 2D side-scrolling life-survival & narrative RPG inspired by *Nobody: The Turnaround* (大多數), localized authentically to **Hanoi Old Quarter (Phố cổ Hà Nội)**.

The player plays as **Nguyễn Văn Minh** (22 years old), a young man from the countryside arriving in Hanoi with minimal savings (`350,000đ`) and a **15,000,000 VNĐ** family debt to repay over **30 days** in Chapter 1, while managing physical health, psychological mood, hunger, injuries, lodging, vocational skills, and street temptations.

---

## 2. Core Design Pillars (Updated Per User Direction)
1. **Long Flexible Scrolling Streets + Overview Map (`[M]`):**
   - Each Hanoi zone supports arbitrary horizontal length (`2400px–3200px`) with smooth camera tracking following Minh along the sidewalk, driven purely by modular segment/spot data (`zones.js`).
   - A dedicated **Hanoi Old Quarter Overview Map (`[M]`)** shows all 6 interconnected districts, active jobs/requirements, entertainment park, and lets players travel via **Walking** (free, costs time + slight stamina), **City Bus** (`7,000đ`, medium speed), or **Xe Ôm** (`20,000đ`, instant).
2. **8 Distinct Hanoi Jobs With Real Skill & Risk/Reward Challenges:**
   - Every job uses an interactive minigame with explicit entry requirements, performance-based pay, and realistic failure/injury risks.
3. **Park, Folk Fair Games & Northern Lottery (Giải trí – Giết thời gian – Cá độ):**
   - **Vườn Hoa & Bờ Hồ Công Viên** provides free/cheap stress relief plus fairground mini-gambling (**Ném vòng**, **Bầu Cua Tôm Cá**), and sidewalk **Ghi Lô Đề** settles daily at `19:00` with authentic Northern payout odds and psychological *win/loss* consequences.

---

## 3. Expanded 6-Zone Hanoi Map Layout

| Zone ID | Name | Length | Key Locations & Activities |
|---|---|---|---|
| `alley` | **Ngõ Trọ Bình Dân** | `1920px` | Phòng trọ (ngủ/nâng cấp), Bể nước chung, Bảng tin & Sổ trả nợ / Gọi về quê |
| `street` | **Mặt Phố Cổ & Ẩm Thực** | `2880px` | Quán Trà Đá Chú Hùng (+ Ghi Lô Đề), Cơm Bình Dân, Quán Phở/Bún Chả (**Bưng bê**), Tiệm Cafe – Trà Sữa (**Pha chế**) |
| `parking_office` | **Phố Văn Phòng & Bãi Xe** | `2560px` | Bãi **Trông xe máy**, Ngã tư **Phát tờ rơi**, Tiệm bánh mì / Đồ uống nhanh |
| `construction` | **Công Trường & Phế Liệu** | `2560px` | Công trường **Phụ hồ**, Bãi **Thu mua ve chai**, Điểm nghỉ công nhân |
| `market` | **Chợ, Tiệm Sửa Xe & Bến Xe** | `2880px` | Tiệm **Sửa xe & Học nghề**, Trạm **Shipper Phố Cổ**, Nhà thuốc (chữa chấn thương), Sạp đồ dùng |
| `park` | **Công Viên & Bờ Hồ** | `2560px` | Ghế đá hóng gió, Xà đơn tập thể lực, Sạp **Ném vòng**, Sới **Bầu Cua Tôm Cá** |
| `night_alley` | **Ngõ Đèn Mờ (Mở `18:00–24:00`)** | `1920px` | Phố đèn lồng/neon hồng đêm: Quán **Tẩm quất thư giãn** & **Karaoke / Quán rượu đêm** (phong cách gợi cảm nhẹ PG-13, không 18+) để xả stress cực nhanh |

---

## 4. Job Roster, Requirements & Challenge/Risk Matrix (8 Jobs)

| Tier | Job | Entry Requirement | Minigame Challenge | Success Pay (4h) | Failure / Risk Consequence |
|---|---|---|---|---|---|
| **1** | **Nhặt ve chai** | None | Sort valuable recyclables quickly, avoid broken glass/needles | `150k–260k` + Craft XP | Touching glass causes **Đứt tay** (`-8 Health`, `-6 Mood`) |
| **1** | **Phát tờ rơi** | None | Target receptive pedestrians, avoid busy guards/angry commuters | `190k–300k` + Social XP | Caught by security: flyers confiscated (`-50%` pay, `-10 Mood`) |
| **1** | **Trông xe máy** | None | Issue matching numbered chalk/paper tickets & return exact bike during rush | `220k–340k` + Social/Log XP | Wrong bike/scratched mirror penalty (`-80k` to `-150k`, `-12 Mood`) |
| **1** | **Phụ hồ công trường** | `Physical >= 5`, `Health >= 40` | Timing & balance meter carrying bricks/mortar without dropping | `300k–460k` + Physical XP | Dropped stack: pay docked `-60k`, risk **Đau lưng** (`-12 Health`) |
| **2** | **Bưng bê quán ăn** | `Social >= 12` | Memorize multi-table orders (`Phở, Bún chả, Trà đá`) & deliver fast | `340k–520k` + Social XP | Wrong table / spilled bowl: pay docked, `-10 Mood`, `-3 Rep` |
| **2** | **Pha chế Trà sữa – Cafe** | `Craft >= 12` or `Barista Cert (150k)` | Build drink recipes in exact order under queue timer | `380k–580k` + Craft XP | Ruined drink deducted (`-30k` ingredient penalty) |
| **3** | **Chạy Shipper Phố Cổ** | `Logistics >= 15`, Bike (`60k/day` rent or `3.5M` buy), `Delivery Cert` | Route across 36-street mini-map avoiding roadblocks/jams before timer ends | `480k–750k` + Logistics XP | Late/cancelled order penalty (`-50k`, `-4 Rep`, `-8 Mood`) |
| **3** | **Thợ sửa xe máy** | `Craft >= 22`, `Repair Cert (400k)` | Diagnose symptom + apply 3-step repair tools in proper sequence | `550k–850k` + Craft XP | Wrong diagnosis wastes parts (`-70k` shop deduction) |

---

## 5. Entertainment, Risk & Northern Lottery Mechanics (`M4` + `M1.5`)
1. **Free / Low-Cost Park Recovery:**
   - **Ngồi ghế đá công viên (1h, 0đ):** `+6 Mood`, `+4 Stamina`.
   - **Tập xà đơn / Chạy bộ (1h, 0đ):** `+2 Physical`, `+3 Health`, `-10 Stamina`, `-6 Hunger`.
   - **Ngồi xem các cụ đánh cờ (1h, 0đ):** `+1 Social`, `+5 Mood`.
2. **Sạp Ném Vòng Hội Chợ (15.000đ/lượt, 1h):**
   - Skill-based aim & power bar minigame (`3` rings/turn).
   - Small bottle hit: `+30.000đ`, `+3 Mood`; Medium prize: `+70.000đ`, `+6 Mood`; Grand bottle jackpot: `+180.000đ`, `+12 Mood`; Miss all: lose `15.000đ`, `-3 Mood`.
3. **Sới Bầu Cua Tôm Cá (Cược 10k / 20k / 50k / 100k, 1h):**
   - Choose 1–3 symbols (`Bầu, Cua, Tôm, Cá, Gà, Nai`) and shake 3 dice.
   - Match 1/2/3 dice = win `1x / 2x / 3x` stake + original stake back (`+5` to `+12 Mood`). Lose = forfeit stake (`-5 Mood`).
4. **Ghi Lô Đề Vỉa Hè (Mua ban ngày `06:00–18:00`, Quay số lúc `19:00`):**
   - **Đánh Đề (2 số cuối Giải ĐB):** Chọn 1 số `00–99`, cược `10k–200k`. Trúng (`1/100`) ăn **70x** (`+25 Mood`, hiệu ứng *Hưng phấn* hoặc *Say máu đỏ đen* nếu chơi liên tiếp). Trượt mất cược (`-6 Mood`).
   - **Đánh Lô (Chuẩn miền Bắc):** `1 điểm = 23.000đ` (tối đa `10 điểm/ngày` trong Chương 1). Quay 27 giải (`00–99`); mỗi nháy trùng 2 số cuối ăn **80.000đ/điểm** (`+10 Mood`). Trượt mất tiền (`-6 Mood`).
   - **Rủi ro nghiện cờ bạc (Consequence):** Đánh bạc/lô đề thắng lớn hoặc thua quá `3` lần liên tiếp gắn trạng thái **Say máu đỏ đen** (`-8 Mood` mỗi ngày không đánh, giảm nhẹ hiệu suất tập trung khi học/làm cho đến khi nghỉ ngơi giải tỏa ở công viên).
5. **Ngõ Đèn Mờ — Tẩm Quất & Karaoke Đêm (Mở cửa `18:00–24:00`, PG-13):**
   - **Tẩm quất thư giãn (`180.000đ`, `2h`):** Hồi `+32 Mood`, `+10 Stamina`, `-8 Hunger`.
   - **Karaoke / Quán rượu đêm (`350.000đ`, `3h`):** Giải stress mạnh `+55 Mood`, nhưng `-15 Stamina`, `-3 Reputation` (dễ bị đồn thổi nếu đi thường xuyên).
   - *Ràng buộc hình ảnh:* Không 18+, chỉ vẽ không khí ánh đèn hồng/tím phố đêm và các cô gái tiếp viên mặc váy ngắn/áo hai dây thời trang đêm mang tính gợi cảm nhẹ kiểu *Nobody*.

---

## 6. Revised Step-by-Step Build Roadmap (Quality-Gated)

| Step / Module | Scope | Depends On | Quality Gate |
|---|---|---|---|
| **M0** | Initial Spec & Hanoi Art Benchmarks | — | ✅ Approved |
| **M1** | Core Sim v1 (Clock, Vitals, Debt, Save/Load) | M0 | ✅ 5/5 tests |
| **M2** | World v1 (4 `1280px` scenes + Walk Sprites + HUD) | M1 | ✅ 8/8 tests & Browser QA |
| **M1.5** | **Core Sim v2:** Status effects (`injured`, `gamblerRush`), Bike rental/ownership, Daily 19:00 Lottery engine, Job risk hooks | M1 | Unit + 30-day balance tests (both honest grind & risky gamble paths) |
| **M2.5** | **World v2:** Long scrolling street camera (`2560px+` per zone), new **Park** & **Parking/Office** art, **Hanoi Overview Map (`[M]`)** with Walk/Bus/Xe Ôm | M1.5, M2 | Browser QA: smooth camera scroll across 6 zones + fast-travel Map |
| **M3-A** | **4 Tier-1 Jobs Minigames:** Ve chai, Phát tờ rơi, Trông xe máy, Phụ hồ (with real injury/penalty risks) | M1.5, M2.5 | Unit + Browser playtest of all 4 minigames |
| **M3-B** | **4 Tier-2 & 3 Jobs Minigames:** Bưng bê quán ăn, Pha chế Trà sữa/Cafe, Shipper mini-map, Thợ sửa xe | M3-A | Unit + Browser playtest of all 4 minigames |
| **M4** | **Park, Folk Games, Lottery & Economy:** Ném vòng, Bầu Cua, Lô Đề 19h draw, Vocational school, Clinic, Lodging upgrades | M1.5, M2.5 | Balance test & Browser QA of gambling/economy edge cases |
| **M5** | **Living Streets, NPCs & 30-Day Story:** Ambient pedestrians/traffic/weather, NPC schedules & dialogues, random city events, 4+ endings | M3-B, M4 | Full branching & ending test suite |
| **M6** | **Hanoi Soundscape & Final Polish:** Ambient street audio, SFX, full 30-day playthrough QA | M5 | End-to-end playthrough & zero console errors |

---

## 7. Commands
- **Run all tests:** `node --test "C:\Users\ADMIN\.gemini\antigravity\scratch\nobody-hanoi\tests\*.test.js"`
- **Start local server:** `node "C:\Users\ADMIN\.gemini\antigravity\scratch\nobody-hanoi\server.js"` (`http://127.0.0.1:4175`)
