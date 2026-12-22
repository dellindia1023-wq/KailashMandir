-- Migration: CMS-managed Contact Page settings & Devotee Contact Inquiries table

-- 1. Dynamic Contact Page CMS Settings
CREATE TABLE IF NOT EXISTS public.contact_page_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hero_title TEXT NOT NULL DEFAULT 'Contact',
  hero_highlight TEXT NOT NULL DEFAULT 'Temple Trust',
  hero_subtitle TEXT NOT NULL DEFAULT 'Reach Shri Kailash Mahadev Mandir, Sikandra, Agra for Darshan, Rudrabhishek Booking, Temple Tours & Pilgrim Support',
  hero_mantra TEXT NOT NULL DEFAULT 'तीर्थ दर्शन एवं संपर्क',
  hero_badge TEXT NOT NULL DEFAULT 'यमुना तट, सिकंदरा आगरा · Sikandra Agra',
  section_badge TEXT NOT NULL DEFAULT 'Mandir Sampark Kendra',
  section_title TEXT NOT NULL DEFAULT 'Connect With',
  section_highlight TEXT NOT NULL DEFAULT 'Kailash Mahadev Mandir',
  section_subtitle TEXT NOT NULL DEFAULT 'Plan your sacred yatra to the historic Twin Shivlings established by Maharishi Parashuram on the banks of the Yamuna River.',
  temple_name TEXT NOT NULL DEFAULT 'Shri Kailash Mahadev Mandir, Agra',
  address_lines JSONB NOT NULL DEFAULT '["Shri Kailash Mahadev Mandir Trust", "Near Kailash Gate, Sikandra, Yamuna Bank", "Agra, Uttar Pradesh - 282007"]'::jsonb,
  phone_numbers JSONB NOT NULL DEFAULT '["+91 88596-92841", "+91 88596-92841 (WhatsApp)"]'::jsonb,
  email_addresses JSONB NOT NULL DEFAULT '["kailashmahadevagra@gmail.com"]'::jsonb,
  whatsapp_number TEXT NOT NULL DEFAULT '918859692841',
  timings_lines JSONB NOT NULL DEFAULT '["Morning Darshan: 4:00 AM – 12:30 PM", "Evening Darshan: 4:00 PM – 10:00 PM", "Mangla Aarti: 5:30 AM · Sandhya Aarti: 6:30 PM"]'::jsonb,
  maps_directions_url TEXT NOT NULL DEFAULT 'https://www.google.com/maps/search/?api=1&query=Kailash+Mahadev+Temple+Sikandra+Agra',
  maps_embed_url TEXT NOT NULL DEFAULT 'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3556.4!2d77.9356!3d27.2381!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x3955eee8c3e8c3e8%3A0x0!2zMjfCsDE0JzE4LjkiTiA3N8KwNTYnMTAuMiJF!5e0!3m2!1sen!2sin!4v1713600000000!5m2!1sen!2sin',
  sacred_quote TEXT NOT NULL DEFAULT 'ॐ नमः शिवाय · जहाँ महादेव के युगल स्वरूप का वास है, वहाँ हर भक्त की प्रार्थना स्वीकार होती है।',
  desk_cards JSONB NOT NULL DEFAULT '[{"title":"Puja & Rudrabhishek Desk","desc":"Sankalp booking guidance, slot availability & pandit allocation.","icon":"Flame","actionLabel":"Book Puja","actionUrl":"/pujas"},{"title":"Yatra & Darshan Help","desc":"Directions from Agra Cantt, Sikandra NH-19 & festival entry info.","icon":"Navigation","actionLabel":"View Timings","actionUrl":"/darshan-timings"},{"title":"Seva & Donation Office","desc":"Temple Annadaan, Gau Seva & Digital Seva acknowledgment support.","icon":"Heart","actionLabel":"Offer Seva","actionUrl":"/donate"}]'::jsonb,
  faqs JSONB NOT NULL DEFAULT '[{"q":"Where is Shri Kailash Mahadev Temple located in Agra?","a":"The temple is located in Kailash Village near Sikandra (off NH-19) on the serene banks of the Yamuna River, approximately 3.5 km from Akbar Tomb and 11 km from Agra Cantt."},{"q":"What are the daily darshan and aarti timings?","a":"The temple opens early for Mangla Aarti around 4:00 AM–5:30 AM, remains open till 12:30 PM, reopens from 4:00 PM to 10:00 PM with grand Sandhya Aarti in the evening."},{"q":"How can I book Rudrabhishek or special puja online?","a":"You can book Pujas directly on our Pujas page with your Gotra, Nakshatra & preferred slot, or reach our Puja Helpdesk via phone/WhatsApp."},{"q":"Is parking and footwear storage available at the temple?","a":"Yes, courtyard parking for cars and two-wheelers along with complimentary Juta Ghar (footwear stand) is available at the main gate."},{"q":"How can I receive temple festival notices & updates?","a":"Subscribe in the Temple Updates box in our footer or on the Notice Board to receive instant confirmation and festival notice emails."}]'::jsonb,
  cta_mantra TEXT NOT NULL DEFAULT 'ॐ नमः शिवाय',
  cta_title TEXT NOT NULL DEFAULT 'Plan Your Sacred Yatra Today',
  cta_subtitle TEXT NOT NULL DEFAULT 'Check live darshan timings, perform 14-step online abhishek, or reserve a Vedic puja slot with our temple priests.',
  cta_button_text TEXT NOT NULL DEFAULT 'View Darshan Timings',
  cta_button_link TEXT NOT NULL DEFAULT '/darshan-timings',
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.contact_page_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can read contact page settings" ON public.contact_page_settings;
CREATE POLICY "Public can read contact page settings"
  ON public.contact_page_settings
  FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Admins can manage contact page settings" ON public.contact_page_settings;
CREATE POLICY "Admins can manage contact page settings"
  ON public.contact_page_settings
  FOR ALL
  USING (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.has_role(auth.uid(), 'super_admin'::public.app_role)
  )
  WITH CHECK (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.has_role(auth.uid(), 'super_admin'::public.app_role)
  );

INSERT INTO public.contact_page_settings (temple_name)
SELECT 'Shri Kailash Mahadev Mandir, Agra'
WHERE NOT EXISTS (SELECT 1 FROM public.contact_page_settings);

-- 2. Devotee Contact Inquiries Table
CREATE TABLE IF NOT EXISTS public.contact_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  phone TEXT,
  email TEXT NOT NULL,
  inquiry_type TEXT NOT NULL DEFAULT 'General Darshan',
  subject TEXT,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'replied', 'resolved')),
  admin_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_contact_messages_created ON public.contact_messages (created_at DESC);

ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can submit contact messages" ON public.contact_messages;
CREATE POLICY "Public can submit contact messages"
  ON public.contact_messages
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "Admins can manage contact messages" ON public.contact_messages;
CREATE POLICY "Admins can manage contact messages"
  ON public.contact_messages
  FOR ALL
  USING (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.has_role(auth.uid(), 'super_admin'::public.app_role)
  )
  WITH CHECK (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.has_role(auth.uid(), 'super_admin'::public.app_role)
  );
