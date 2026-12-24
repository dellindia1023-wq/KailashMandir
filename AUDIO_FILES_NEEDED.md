# Sacred Vedic Audio Files Checklist (`/public/audio/`)

The Online Puja Sanctum uses `VedicAudioPlayer` (`src/lib/VedicAudioPlayer.js`) to play pure Vedic Sanskrit chants and temple instruments with **zero robotic TTS**. Upload MP3 files either via the **Admin -> Sanctum CMS** panel (stored dynamically in Supabase Storage) OR place them directly inside `public/audio/` using the filenames below:

## 1. 14-Step Vedic Abhishek & Maha Aarti MP3s
- `/public/audio/step-1-jal.mp3` — Step 1: Shuddhodaka Jal Snan (`ॐ तत्पुरुषाय विद्महे...`)
- `/public/audio/step-2-doodh.mp3` — Step 2: Payah (Doodh) Snan (`ॐ आप्यायस्व समे तु ते...`)
- `/public/audio/step-3-dahi.mp3` — Step 3: Dadhi (Dahi) Snan (`ॐ दधिक्राव्णो अकारिषं...`)
- `/public/audio/step-4-ghee.mp3` — Step 4: Ghrit (Ghee) Snan (`ॐ घृतं मिमिक्षे...`)
- `/public/audio/step-5-shahad.mp3` — Step 5: Madhu (Shahad) Snan (`ॐ मधु वाता ऋतायते...`)
- `/public/audio/step-6-sharkara.mp3` — Step 6: Sharkara Snan (`ॐ अपां रसमुद्वयसँ...`)
- `/public/audio/step-7-gangajal.mp3` — Step 7: Ganga Jal Mahasnana (`ॐ गङ्गे च यमुने चैव...`)
- `/public/audio/step-8-itra.mp3` — Step 8: Sugandhita Itra (`ॐ गन्धद्वारां...`)
- `/public/audio/step-9-chandan.mp3` — Step 9: Shwet Chandan (`ॐ श्रीखण्डं चन्दनं...`)
- `/public/audio/step-10-lal-chandan.mp3` — Step 10: Rakta Chandan (`ॐ रक्तचन्दनसंमिश्रं...`)
- `/public/audio/step-11-bilvapatra.mp3` — Step 11: Bilvapatra (`त्रिदलं त्रिगुणाकारं...`)
- `/public/audio/step-12-pushpa-mala.mp3` — Step 12: Pushpa Mala (`माल्यादीनि सुगन्धीनि...`)
- `/public/audio/step-13-prashad.mp3` — Step 13: Naivedhya Bhog (`ॐ शर्कराखण्डखाद्यानि...`)
- `/public/audio/step-14-maha-aarti.mp3` — Step 14: Karpoor Gauram Maha Aarti (`कर्पूरगौरं करुणावतारं...`)

## 2. Deity Specific Mantras & Daily Shubh Mantra Bar
- `/public/audio/mantra-mahadev.mp3` — Baba Kailash Mahadev (`ॐ नमः शिवाय`)
- `/public/audio/mantra-laxmi.mp3` — Maa Laxmi & Parvati (`ॐ श्रीं महालक्ष्म्यै नमः`)
- `/public/audio/mantra-ganesh.mp3` — Shri Ganesh Ji (`ॐ गं गणपतये नमः`)
- `/public/audio/mantra-hanuman.mp3` — Shri Hanuman Ji (`ॐ हं हनुमते नमः`)
- `/public/audio/shubh-mantra.mp3` — Daily Mini-Player Bar (`आज का शुभ मंत्र`)

## 3. Sacred Temple Instrument Sounds
- `/public/audio/shankh.mp3` — Panchjanya Shankhnaad
- `/public/audio/bell.mp3` — Hanging Sanctuary Brass Bell (`घंटी`)
- `/public/audio/manjira.mp3` — Brass Cymbals (`मंजीरा`)
- `/public/audio/nagada.mp3` — Temple Ceremonial Drum (`नगाड़ा`)
- `/public/audio/damru.mp3` — Baba Mahadev's Damru (`डमरू`)

> **Fallback behavior:** If any MP3 has not yet been uploaded, the player automatically displays `"मंत्र पाठ जारी है..."` cleanly without speaking robotic Western text-to-speech.
