# מאור מגוף שלישי: מה לבקש מ-ChatGPT

הרשימה בנויה לפי השוטים שבאמת רואים במשחק. הזוויות והגובה של המצלמה חושבו מהקוד.

## מה לצרף ל-ChatGPT

1. `assets/buildings/kid_row_1.png`: ככה מאור נראה (זה המקור לדמות).
2. `assets/doom/faces.png`: הפרצופים שלו.
3. צילום מסך אחד מהסיבוב באוויר, כדוגמה למה **לא** רוצים (הוא נראה עומד על שתי רגליים באוויר).

## ההוראה הקבועה (להדביק בתחילת השיחה)

```
We are making sprite frames for a retro Doom-style game. Pixel art, hard edges, no anti-aliasing,
no blur, no gradients. Character height when standing: about 100 "big pixels".

Character (follow the attached picture exactly, same on every frame): a kid, dark navy cap,
curly dark-brown hair, white t-shirt, loose dark jeans, white sneakers. Athletic but still a kid.
No soldier gear, no armor, no gun. His only weapon is a knife with a black handle and a steel blade.

Technical rules:
- One pose per image (or a row of 4 poses at exactly the same scale).
- Solid pure magenta background (#FF00FF). No floor, no shadow, no scenery, no text.
- Square canvas. Same character scale in every image.
- Standing poses: feet on the same ground line, near the bottom.
- Airborne poses: hips in the center of the canvas.
- Full body always inside the frame, knife included.
- Neutral light from the upper front. The game adds the explosion light itself.

The most important rule for airborne poses:
He must NEVER look like he is standing in the air. No two straight legs pointing down side by side,
no flat feet, no relaxed standing posture. The body is in motion: legs bent differently from each
other, one knee pulled up and the other trailing behind, toes pointed, torso arched or leaning,
shirt and curls pushed by the air.
```

## הזוויות

הדמות מסתובבת בשמונה זוויות: 1 פניו אלינו, 2 שלושת רבעי מלפנים כשהוא פונה שמאלה, 3 פרופיל שמאלה, 4 שלושת רבעי מהגב כשהוא פונה שמאלה, 5 מהגב, 6 שלושת רבעי מהגב ימינה, 7 פרופיל ימינה, 8 שלושת רבעי מלפנים ימינה.

## א. הסיבוב באוויר (הכי חשוב, להתחיל מכאן)

המצלמה מקיפה אותו סיבוב שלם **מלמטה** (בערך 30 מעלות). הזמן בהילוך איטי. הסכין בשתי ידיים מעל הראש.

אותה תנוחה קפואה בכל שמונה הזוויות, ובכל זווית שתי תמונות (בד ושיער זזים קצת). **16 תמונות.**

```
Mid-leap hero pose, frozen in slow motion, seen from 30 degrees below.
Both hands raise the knife high above and slightly behind his head, back arched.
Front leg: knee pulled up high toward the chest. Back leg: trailing far behind, knee slightly bent,
toe pointed. Chin down, eyes on a huge target below and ahead.
Give me this exact same pose as a turnaround of 8 angles (45 degrees apart).
Then a second version of each angle where only the shirt and the curls move.
```

## ב. עומד ומתכונן לקרב (על הרצפה)

| שם | זווית | מה רואים | תמונות |
|---|---|---|---|
| `stand` | 8 | עומד רגוע ונושם: שאיפה ונשיפה | 2 |
| `to_ready` | 8 | באמצע המעבר: מתחיל לפשק רגליים ולהוריד את המרכז | 1 |
| `ready` | 8 | רגליים בפישוק, אחת קדימה, כתפיים פתוחות, נושם | 2 |
| `ready_back` | 6 ו-5 | אותה עמידה מאחורי הכתף, הוא מסתכל על הכדור הענק | 2 לכל זווית |

## ג. הצלילה אל הכדור (שישה קאטים לפי התוף)

| שם | זווית וגובה מצלמה | מה רואים | תמונות |
|---|---|---|---|
| `fall_side` | 3, מלמטה | רחוק, קטן מול הכדור: מתקמר, סכין מעל הראש, רגליים נגררות מאחור | 1 |
| `fall_face` | 2, מלמטה חזק | הפנים שלו מול אורות התקרה, נחוש, מתחיל להתכופף קדימה | 1 |
| `fall_close` | 3, בגובה העיניים | תקריב ושקט: הסכין מתהפכת כלפי מטה | 2 |
| `fall_far` | 4, קצת מלמטה | נקודה קטנה מעל הכדור: גוף ארוך ואלכסוני, ברור כצללית | 1 |
| `fall_above` | 4, מלמעלה (40 מעלות) | צונח שכוב על הבטן, ראש למטה, רגליים פתוחות, סכין קדימה | 1 |
| `fall_strike` | 2, מלמטה עד גובה העיניים | בא ישר אלינו מלמעלה: שתי ידיים על הסכין, מכוונת למטה, ברכיים מקופלות | 3 |

## ד. הנעיצה (מבחוץ, בהילוך איטי)

זווית 2, בגובה העיניים. הוא מרוסק אל תוך הכדור: ברכיים וגוף נלחצים, הסכין שוקעת. **3 תמונות** (פגיעה, שוקע, דוחף עד הסוף).

## ה. נזרק מהפיצוץ

| שם | מה רואים | תמונות |
|---|---|---|
| `blown` | מתגלגל באוויר בלי שליטה: שכוב, הפוך, ידיים ורגליים פתוחות. לולאה של סיבוב שלם, כל תמונה בזווית אחרת. **אין תנוחה שנראית כמו עמידה.** | 8 |
| `drop` | זווית 4: יורד מהר, רגליים מתחילות להגיע לרצפה, ברכיים כפופות, ידיים למעלה | 2 |

## ו. הנחיתה והקימה

כולן בזווית 4 (מהגב, באלכסון, מביט שמאלה), מצלמה נמוכה.

| שם | מה רואים | תמונות |
|---|---|---|
| `land` | פגיעה ברצפה: כריעה עמוקה, יד אחת על הרצפה, השנייה פתוחה הצידה | 1 |
| `crouch` | נשאר כרוע ונושם בכבדות | 2 |
| `rise` | קם לאט, שלושה שלבים | 3 |
| `ready_after` | עומד בפישוק ונושם | 2 |
| `look_away` | רק הראש מסתובב לאט | 3 |

## סדר עבודה מומלץ

1. א (הסיבוב). מחזירים אליי, אני מחבר לתצוגה ובודקים שהסגנון והגודל טובים.
2. ג ו-ד.
3. ה ו-ו.
4. ב.

כדאי לשמור כל קובץ בשם מהטבלה, הזווית ומספר, למשל `orbit_3_1.png` או `fall_face_2_1.png`. את הרקע, ההקטנה והחיתוך אני עושה.

## סבב שני: מה חסר אחרי הגיליון הראשון

אחרי הפיצוץ הסכין עפה ממנו, ובגיליון כל העמידות עם סכין. בנוסף הכריעות מראות את הפנים מהצד, והמצלמה שם רואה אותו מהגב באלכסון.
לצרף את הגיליון הראשון, ולבקש:

```
Same character, same pixel style and scale as the attached sheet, solid magenta background.
NO KNIFE in any of these frames, both hands empty.
(In all other frames the knife always stays in his right hand, also when seen from behind.)
Camera sees him from behind, three quarters, he is turned to the left. Low camera.
1. Hard landing: deep crouch, one hand on the floor, other arm out.
2. Staying crouched, breathing heavily (2 frames).
3. Slowly rising (3 stages).
4. Standing with legs apart, breathing (2 frames).
5. Only the head turns slowly further to the left (3 frames).
```

**התקבל (2026-12-05):** ארבעה פריימי נחיתה וקימה מהגב, בלי סכין (`assets/reference/maor-chatgpt/sheet-02.png`). חוברו קבוע דרך `tools/make-maor-rise.js`. נשימה והפניית ראש נוספת עוד לא התקבלו.
