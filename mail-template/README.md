# Mail Template

واجهة بريد جاهزة تغيّر عليها الاسم واللوجو والألوان والخط، والألوان بتتوزع بنفس نسب التصميم الأصلي.

## مهم قبل التشغيل

دي **واجهة تجريبية (prototype) بس**:
- مفيش إرسال أو استقبال إيميلات حقيقي.
- صفحة تسجيل الدخول **مش بتتحقق من أي حاجة**، فأي حد يقدر يفتح الصفحات.
- البيانات بتتحفظ في متصفح كل مستخدم.

ما تستخدمهاش لبيانات حقيقية، وما تقدّمهاش للمستخدمين على إنها بريد شغال، قبل ربطها بسيرفر بريد ونظام دخول.

## المطلوب

[Node.js](https://nodejs.org) إصدار 18 أو أحدث. مفيش أي مكتبات محتاجة تتثبت.

## التشغيل

Windows (PowerShell):

```powershell
$env:BRAND_PASSWORD = "اكتب-باسورد-قوي"
node server.js
```

Linux / macOS:

```bash
BRAND_PASSWORD='اكتب-باسورد-قوي' node server.js
```

افتح `http://localhost:8091`. لتغيير البورت استخدم متغير `PORT`.

## تغيير اللوجو والهوية

### من المتصفح

1. افتح `http://localhost:8091/brand-setup`.
2. اكتب الاسم والدومين، وارفع اللوجو، واختار اللونين، والخط لو حابب.
3. اكتب الباسورد ودوس **Save brand**، وبعدها اعمل reload.

صفحة الإعداد بتشتغل بس لو `BRAND_PASSWORD` متحدد. بعد ما تخلّص، تقدر تشغّل السيرفر من غيره عشان تتقفل.

### أو بإيدك

حط اللوجو في فولدر `brand` باسم `logo.png` (أو jpg / svg / webp) وعدّل `brand/brand.json`:

```json
{
  "name": "Acme",
  "domain": "acme.com",
  "primary": "#1E1033",
  "accent": "#F2A65A",
  "font": "Cairo",
  "logo": "logo.png",
  "logoBackground": "white"
}
```

| الإعداد | معناه |
|---|---|
| `nameArabic` | الاسم بالعربي (اختياري). بيظهر مكان الاسم في النصوص العربي، ولو فاضي بيتحط الاسم الإنجليزي. بيتعدّل من brand.json بس |
| `background` | لونين لتدرّج خلفية الصفحة في الوضع الفاتح (اختياري) |
| `surface` | لونين لتدرّج الشريط والكروت بدل اللون الغامق في الوضع الفاتح (اختياري) |
| `action` | لونين لتدرّج الأزرار وحالات الاختيار، والكتابة عليه بيضا (اختياري) |
| `primary` | اللون الغامق: الخلفيات الغامقة والنصوص. كل درجاته بتتعمل منه |
| `accent` | اللون الفاتح المميز: الأزرار والتحديد. كل درجاته بتتعمل منه |
| `font` | اسم خط من Google Fonts، أو فاضي للخط الأصلي |
| `logoBackground` | `white` أو `primary` أو `none` |

اختار `primary` غامق و`accent` أفتح منه بوضوح، وإلا النص مش هيتقري.

ألوان الحالات (الأحمر والأخضر والأصفر) ثابتة ومش بتتغير مع الهوية.

## الرفع على سيرفر Linux

1. انسخ الفولدر كله، مثلاً إلى `/opt/mail-template`.
2. اعمل الملف `/etc/systemd/system/mail-template.service`:

```ini
[Unit]
Description=Mail Template
After=network.target

[Service]
WorkingDirectory=/opt/mail-template
ExecStart=/usr/bin/node server.js
Environment=PORT=8091
# شيل علامة # وحط باسورد قوي لتشغيل صفحة الإعداد
# Environment=BRAND_PASSWORD=
User=www-data
Restart=always

[Install]
WantedBy=multi-user.target
```

3. اسمح لليوزر بالكتابة في فولدر الهوية، وشغّل الخدمة:

```bash
sudo chown -R www-data /opt/mail-template/brand
sudo systemctl daemon-reload
sudo systemctl enable --now mail-template
```

4. للدومين و HTTPS، حط reverse proxy قدامه. أسهل طريقة [Caddy](https://caddyserver.com)، وده كل ملف `Caddyfile`:

```
mail.example.com {
    reverse_proxy localhost:8091
}
```

استخدم صفحة `/brand-setup` على HTTPS بس، لأن الباسورد بيتبعت مكشوف على HTTP. واقفل بورت 8091 من الـ firewall لما تشتغل ورا الـ proxy.
