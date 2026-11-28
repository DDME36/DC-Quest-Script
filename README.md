# ZENTYR Discord Quest Script

โปรแกรมเปิด Discord Desktop พร้อมโหลดสคริปต์ Quest จาก GitHub แบบ in-memory

> ⚠️ **ข้อควรระวัง:** การทำ Quest automation ขัดต่อ [Terms of Service ของ Discord](https://discord.com/terms)
> บัญชีที่ใช้งานมีความเสี่ยงที่จะถูกจำกัดหรือระงับ ใช้ด้วยความเข้าใจความเสี่ยงเอง
> แนะนำโหมด **SAFE** หรือ **BALANCED** และควรหลีกเลี่ยงการใช้กับบัญชีหลัก

---

## โครงสร้างโปรเจกต์

| ส่วน | ไฟล์ | หน้าที่ |
| :--- | :--- | :--- |
| **Engine (source)** | `src/**` | โค้ดจริงของ Quest Engine แยกเป็นโมดูล |
| **Engine (bundle)** | `zentyr.js` | ไฟล์ที่ build จาก `src/` — เป็นไฟล์ที่ loader โหลดไปรัน **ห้ามแก้มือ** |
| **Loader** | `loader/zentyr_loader.js` | ตัวโหลดที่รันใน Electron: โหลด `zentyr.js` → **ตรวจลายเซ็น** → รัน |
| **Injector** | `ZentyrInjector.cs`, `build.bat` | โปรแกรม C# ที่ติดตั้ง loader เข้า Discord |
| **Signing** | `scripts/`, `keys/` | เครื่องมือเซ็น/ตรวจลายเซ็นของ `zentyr.js` |
| **Tests** | `tests/**` | ชุดทดสอบ (`npm test`) |

ไฟล์ `ZENTYR Discord Script.exe` **ไม่ได้อยู่ใน git แล้ว** — ดาวน์โหลดจากหน้า
[Releases](../../releases) ซึ่ง build อัตโนมัติจาก source พร้อมค่า SHA-256 ให้ตรวจสอบได้

---

## 🔒 ความปลอดภัย: ลายเซ็นสคริปต์ (สำคัญที่สุด)

ทุกครั้งที่เปิด โปรแกรมจะดาวน์โหลด `zentyr.js` เวอร์ชันล่าสุดจาก GitHub มารันในเครื่อง
ของผู้ใช้ สคริปต์นี้เข้าถึงบัญชี Discord ได้เต็มที่ ดังนั้นถ้าใครแก้ไฟล์บน repo ได้
(เช่นบัญชี GitHub ถูก hack) ก็สามารถรันโค้ดอะไรก็ได้บนเครื่องผู้ใช้ทุกคน

loader จึงใช้ **digital signature** กัน: จะรัน `zentyr.js` ก็ต่อเมื่อ **ลายเซ็นตรง
กับ public key ที่ฝังอยู่ใน EXE** เท่านั้น สคริปต์ที่ไม่มีลายเซ็นหรือถูกแก้แม้แต่
ไบต์เดียวจะถูกปฏิเสธและไม่ถูกรัน

- **Private key** อยู่ที่เครื่องผู้ดูแลเท่านั้น (`~/.zentyr/…`) ไม่เคยขึ้น repo
- **Public key** (`keys/zentyr-public.key`) อยู่ใน repo และถูกคอมไพล์เข้า EXE
- รายละเอียดดูที่ [`keys/README.md`](keys/README.md)

---

## การพัฒนา

ต้องมี [Node.js](https://nodejs.org) 20 ขึ้นไป

```bash
npm install          # ติดตั้ง dependency (esbuild)
npm test             # รันชุดทดสอบ
npm run build        # build src/ -> zentyr.js (ยังไม่เซ็น)
```

### ปล่อยสคริปต์เวอร์ชันใหม่

```bash
# ครั้งแรกครั้งเดียว: สร้างคู่กุญแจ (private key เก็บไว้ที่เครื่องคุณ)
npm run keygen

# ทุกครั้งที่แก้โค้ดใน src/
npm run release      # build -> sign -> verify
git add zentyr.js && git commit -m "update engine" && git push
```

เมื่อ push ขึ้น branch `main` ผู้ใช้ที่เปิด EXE รอบถัดไปจะได้สคริปต์ใหม่ทันที
โดยไม่ต้องโหลด EXE ใหม่ (ยกเว้นกรณีเปลี่ยน public key — ต้อง build EXE ใหม่)

> แก้โค้ด engine ที่ `src/**` เท่านั้น แล้ว `npm run release` ส่วน `zentyr.js` เป็น
> ไฟล์ที่ถูก generate — ถ้าแก้มือ CI (`npm run check`) จะ fail

---

## โหมดการทำงาน (Tri-Engine)

บนหน้าต่าง ZENTYR เลือกได้ 3 โหมด (จำค่าไว้ใน `localStorage`):

| | SAFE | BALANCED (แนะนำ) | TURBO |
| :--- | :--- | :--- | :--- |
| เกมพร้อมกัน | 1 | 2 | ทั้งหมด |
| วิดีโอพร้อมกัน | 1 | 2 | 5 |
| ความเร็ววิดีโอ | 2.5x | 5x | 8x |
| หน่วงต่อคำขอ | ~3.2s | ~2.2s | ~1.2s |

---

## วิธีใช้งาน (ผู้ใช้ทั่วไป)

1. ดาวน์โหลด `ZENTYR Discord Script.exe` จากหน้า [Releases](../../releases)
   (ตรวจ SHA-256 ให้ตรงกับที่แนบมาด้วยถ้าต้องการความมั่นใจ)
2. ดับเบิลคลิกเปิด โปรแกรมจะปิด Discord ติดตั้ง loader ชั่วคราว แล้วเปิด Discord ใหม่
3. หน้าต่าง **ZENTYR** จะปรากฏใน Discord — เลือกโหมดได้ตามต้องการ
4. ซ่อนหน้าต่างด้วยปุ่ม `>` หรือ `Shift + .`

ล้างร่องรอยด้วยตนเองโดยไม่เปิดใช้งาน:

```bat
"ZENTYR Discord Script.exe" --cleanup
```

---

## การ build EXE และเปลี่ยนโลโก้

รัน `build.bat` (ต้องมี .NET Framework 4.0+ ซึ่งมากับ Windows อยู่แล้ว) หรือปล่อยให้
GitHub Actions build ให้จาก tag `v*`

เปลี่ยนโลโก้: วางไฟล์ `.ico` ใหม่ทับ `assets/zentyr.ico` แล้ว build ใหม่
(ส่วนโลโก้ในหน้าต่าง ZENTYR มาจาก `assets/brand-logo.png` ซึ่งถูกฝังเข้า `zentyr.js` ตอน build)

---

## หมายเหตุ

สคริปต์ปิดระบบ auto-claim ไว้ ผู้ใช้ต้องกดรับรางวัลเองที่
*Discord Settings → Gift Inventory*
