-- supabase/seed/dev_seed.sql
-- Reference development seed data (NOT auto-run).
-- Prefer running `node backend/scripts/seedDev.js --confirm` from backend/.
-- All records are clearly marked as [SAMPLE] data.

DO $$
DECLARE
  v_biz_id uuid;
  v_agent_id uuid;
  d int;
BEGIN
  IF EXISTS (SELECT 1 FROM public.businesses WHERE name LIKE '[SAMPLE]%') THEN
    RAISE NOTICE 'Sample businesses already exist; skipping dev_seed.sql';
    RETURN;
  END IF;

  -- Sample Business A: Furniture
  INSERT INTO public.businesses (
    name, category, description, email, contact_number, owner_name, owner_mobile,
    address, timezone, preferred_languages, status
  )
  VALUES (
    '[SAMPLE] Kaveri Teak Furniture',
    'Furniture Store',
    '[SAMPLE] Handcrafted teak and modern home furniture showroom in Chennai.',
    'sample-furniture@nightowls.invalid',
    '+910000000001',
    'Sample Owner A',
    '+910000000001',
    '12 Anna Salai, Chennai, Tamil Nadu',
    'Asia/Kolkata',
    ARRAY['ta', 'en']::text[],
    'active'
  )
  RETURNING id INTO v_biz_id;

  INSERT INTO public.ai_agents (business_id, name, status)
  VALUES (v_biz_id, '[SAMPLE] Kaveri Receptionist', 'ready')
  RETURNING id INTO v_agent_id;

  PERFORM public.save_agent_config_version(
    v_agent_id,
    jsonb_build_object(
      'general', jsonb_build_object(
        'agentName', 'Meera (Sample)',
        'businessName', '[SAMPLE] Kaveri Teak Furniture',
        'businessDescription', '[SAMPLE] Handcrafted teak and modern home furniture showroom in Chennai.',
        'greeting', 'Vanakkam! Welcome to Kaveri Teak Furniture. How may I assist you today?',
        'preferredLanguage', 'ta-en',
        'voice', 'meera',
        'speakingStyle', 'Warm, polite, and concise',
        'timezone', 'Asia/Kolkata'
      ),
      'conversation', jsonb_build_object(
        'welcomeMessage', 'Vanakkam, thank you for calling Kaveri Teak Furniture.',
        'selfIdentification', 'I am the AI receptionist for Kaveri Teak Furniture.',
        'answerStyle', 'Clear and concise with Tamil-English friendliness.',
        'unknownQuestionHandling', 'Politely note that a store specialist will call back.',
        'complaintHandling', 'Apologise sincerely, note the issue, and escalate to the manager.',
        'followUpQuestions', 'Ask which room or furniture type they are shopping for.',
        'customerDetailCapture', 'Collect caller name, phone number, and item of interest.',
        'closingStyle', 'Thank them warmly and confirm next steps.'
      ),
      'knowledge', jsonb_build_object(
        'bookingInstructions', 'Showroom visits can be scheduled during business hours.',
        'policies', '[SAMPLE] Delivery timelines vary by custom order.',
        'additionalInfo', '[SAMPLE DATA] Generated for Phase 2-4 development testing.'
      ),
      'safety', jsonb_build_object(
        'escalateUnresolved', true,
        'escalateComplaints', true,
        'extraRules', jsonb_build_array('Never commit to custom wood discounts without owner approval.')
      )
    ),
    '[SAMPLE] Initial seed config',
    NULL
  );

  INSERT INTO public.services (business_id, name, description, price, price_note, currency, category, sort_order)
  VALUES
    (v_biz_id, '[SAMPLE] Solid Teak Sofa Set', '3+1+1 living room teak set', 48000, 'Starting price', 'INR', 'Living Room', 1),
    (v_biz_id, '[SAMPLE] Custom Dining Table', '6-seater teak dining table', NULL, 'Quote based on finish', 'INR', 'Dining', 2),
    (v_biz_id, '[SAMPLE] Wardrobe Consultation', 'Home measurement and design visit', 500, 'Adjusted in final order', 'INR', 'Consultation', 3);

  INSERT INTO public.faqs (business_id, question, answer, language, sort_order)
  VALUES
    (v_biz_id, '[SAMPLE] Do you deliver across Tamil Nadu?', 'Yes, we arrange delivery across Chennai and major Tamil Nadu cities.', 'en', 1),
    (v_biz_id, '[SAMPLE] Can I request custom wood polish?', 'Yes, matte, glossy, and natural teak finishes are available.', 'en', 2),
    (v_biz_id, '[SAMPLE] Showroom open on Sundays?', 'Yes, check our Sunday showroom hours listed in business timings.', 'ta-en', 3);

  FOR d IN 0..6 LOOP
    INSERT INTO public.business_hours (business_id, day_of_week, opens_at, closes_at, is_closed)
    VALUES (v_biz_id, d, '09:30'::time, '20:30'::time, false);
  END LOOP;
END;
$$;
