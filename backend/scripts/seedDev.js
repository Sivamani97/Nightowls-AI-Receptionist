import { env } from "../src/config/environment.js";
import { supabase } from "../src/config/supabase.js";

const SAMPLE_BUSINESSES = [
  {
    name: "[SAMPLE] Kaveri Teak Furniture",
    category: "Furniture Store",
    description:
      "[SAMPLE] Handcrafted teak and modern home furniture showroom in Chennai.",
    email: "sample-furniture@nightowls.invalid",
    contact_number: "+910000000001",
    owner_name: "Sample Owner A",
    owner_mobile: "+910000000001",
    address: "12 Anna Salai, Chennai, Tamil Nadu",
    timezone: "Asia/Kolkata",
    preferred_languages: ["ta", "en"],
    status: "active",
    agentName: "[SAMPLE] Kaveri Receptionist",
    preferredLanguage: "ta-en",
    greeting:
      "Vanakkam! Welcome to Kaveri Teak Furniture. How may I help you today?",
    services: [
      {
        name: "[SAMPLE] Solid Teak Sofa Set",
        description: "3+1+1 living room teak set",
        price: 48000,
        price_note: "Starting price",
        category: "Living Room",
      },
      {
        name: "[SAMPLE] Custom Dining Table",
        description: "6-seater custom teak dining table",
        price: null,
        price_note: "Quote based on finish",
        category: "Dining",
      },
      {
        name: "[SAMPLE] Home Measurement Visit",
        description: "In-home carpentry measurement consultation",
        price: 500,
        price_note: "Adjusted in final order",
        category: "Consultation",
      },
    ],
    faqs: [
      {
        question: "[SAMPLE] Do you deliver across Tamil Nadu?",
        answer:
          "Yes, we arrange delivery across Chennai and major Tamil Nadu cities.",
        language: "en",
      },
      {
        question: "[SAMPLE] Are custom dimensions supported?",
        answer:
          "Yes, our workshop builds custom dimensions after measurement.",
        language: "en",
      },
      {
        question: "[SAMPLE] Do you have EMI options?",
        answer:
          "Please speak with our showroom team during your visit for financing options.",
        language: "ta-en",
      },
    ],
  },
  {
    name: "[SAMPLE] CleanSpark Home Services",
    category: "Cleaning Services",
    description:
      "[SAMPLE] Deep home, kitchen, and sofa cleaning specialists across Coimbatore.",
    email: "sample-cleaning@nightowls.invalid",
    contact_number: "+910000000002",
    owner_name: "Sample Owner B",
    owner_mobile: "+910000000002",
    address: "45 Race Course Road, Coimbatore, Tamil Nadu",
    timezone: "Asia/Kolkata",
    preferred_languages: ["ta", "en"],
    status: "active",
    agentName: "[SAMPLE] CleanSpark Receptionist",
    preferredLanguage: "ta",
    greeting:
      "Vanakkam! CleanSpark Home Services. Which cleaning service can I book for you?",
    services: [
      {
        name: "[SAMPLE] Full Home Deep Cleaning (2BHK)",
        description: "Complete floor, bathroom, and kitchen sanitisation",
        price: 3499,
        price_note: "Standard 2BHK rate",
        category: "Home Cleaning",
      },
      {
        name: "[SAMPLE] Sofa & Upholstery Shampooing",
        description: "Per seat fabric deep extraction cleaning",
        price: 350,
        price_note: "Per seat",
        category: "Upholstery",
      },
      {
        name: "[SAMPLE] Commercial Office Cleaning",
        description: "After-hours office sanitisation",
        price: null,
        price_note: "Quote after square-footage check",
        category: "Commercial",
      },
    ],
    faqs: [
      {
        question: "[SAMPLE] Do you bring your own cleaning supplies?",
        answer:
          "Yes, our team brings eco-safe machines and cleaning solutions.",
        language: "en",
      },
      {
        question: "[SAMPLE] How long does a 2BHK deep clean take?",
        answer: "Typically 4 to 5 hours with a 3-person crew.",
        language: "en",
      },
      {
        question: "[SAMPLE] Weekend slots available?",
        answer: "Yes, Saturday and Sunday morning slots are available.",
        language: "ta-en",
      },
    ],
  },
  {
    name: "[SAMPLE] Metro Spark Electronics",
    category: "Electronics & Repair",
    description:
      "[SAMPLE] Authorised appliance sales and service centre in Madurai.",
    email: "sample-electronics@nightowls.invalid",
    contact_number: "+910000000003",
    owner_name: "Sample Owner C",
    owner_mobile: "+910000000003",
    address: "88 KK Nagar Main Road, Madurai, Tamil Nadu",
    timezone: "Asia/Kolkata",
    preferred_languages: ["ta", "en"],
    status: "draft",
    agentName: "[SAMPLE] Metro Spark Receptionist",
    preferredLanguage: "en",
    greeting:
      "Hello! You have reached Metro Spark Electronics. How can I help you today?",
    services: [
      {
        name: "[SAMPLE] AC General Service",
        description: "Filter wash, coil check, and cooling inspection",
        price: 699,
        price_note: "Split AC unit",
        category: "AC Service",
      },
      {
        name: "[SAMPLE] TV Wall Mounting",
        description: "Installation for 32 to 65 inch LED/OLED TVs",
        price: 899,
        price_note: "Bracket excluded",
        category: "Installation",
      },
      {
        name: "[SAMPLE] Motherboard Repair Diagnostic",
        description: "In-shop component diagnosis",
        price: null,
        price_note: "Estimate shared after inspection",
        category: "Repair",
      },
    ],
    faqs: [
      {
        question: "[SAMPLE] Do repairs carry a service warranty?",
        answer: "Yes, replaced parts carry a 90-day service warranty.",
        language: "en",
      },
      {
        question: "[SAMPLE] Is home technician visit available?",
        answer: "Yes, home visits are available within Madurai city limits.",
        language: "en",
      },
      {
        question: "[SAMPLE] What are your Sunday hours?",
        answer: "We are closed on Sundays for routine service.",
        language: "ta-en",
      },
    ],
  },
];

async function main() {
  if (env.isProduction) {
    console.error("Refusing to run dev seed when NODE_ENV=production.");
    process.exit(1);
  }

  if (!process.argv.includes("--confirm")) {
    console.error(
      "Safety check: pass --confirm to insert sample development businesses.\nUsage: node scripts/seedDev.js --confirm"
    );
    process.exit(1);
  }

  for (const sample of SAMPLE_BUSINESSES) {
    const { data: existing, error: lookupError } = await supabase
      .from("businesses")
      .select("id, name")
      .eq("name", sample.name)
      .maybeSingle();

    if (lookupError) throw lookupError;

    if (existing) {
      console.log(`Skipping existing sample business: ${sample.name}`);
      continue;
    }

    const { data: business, error: bizErr } = await supabase
      .from("businesses")
      .insert({
        name: sample.name,
        category: sample.category,
        description: sample.description,
        email: sample.email,
        contact_number: sample.contact_number,
        owner_name: sample.owner_name,
        owner_mobile: sample.owner_mobile,
        address: sample.address,
        timezone: sample.timezone,
        preferred_languages: sample.preferred_languages,
        status: sample.status,
      })
      .select()
      .single();

    if (bizErr) throw bizErr;

    const { data: agent, error: agentErr } = await supabase
      .from("ai_agents")
      .insert({
        business_id: business.id,
        name: sample.agentName,
        status: "draft",
      })
      .select()
      .single();

    if (agentErr) throw agentErr;

    const initialConfig = {
      general: {
        agentName: sample.agentName,
        businessName: sample.name,
        businessDescription: sample.description,
        greeting: sample.greeting,
        preferredLanguage: sample.preferredLanguage,
        voice: "meera",
        speakingStyle: "Warm, polite, and concise",
        timezone: sample.timezone,
      },
      conversation: {
        welcomeMessage: sample.greeting,
        selfIdentification: `I am the AI receptionist for ${sample.name}.`,
        answerStyle: "Clear, helpful, and brief.",
        unknownQuestionHandling:
          "Politely explain that a team member will follow up.",
        complaintHandling:
          "Apologise sincerely, note details, and escalate to the owner.",
        followUpQuestions: "Ask how we can best assist or schedule a callback.",
        customerDetailCapture:
          "Collect caller name, mobile number, and service enquiry.",
        closingStyle: "Thank the caller politely and confirm next steps.",
      },
      knowledge: {
        bookingInstructions:
          "Confirm preferred day and time window; callback confirms slot.",
        policies: "[SAMPLE] Standard business terms apply.",
        additionalInfo: "[SAMPLE DATA] Seeded for local development only.",
      },
      safety: {
        escalateUnresolved: true,
        escalateComplaints: true,
        extraRules: [],
      },
    };

    const { error: cfgErr } = await supabase.rpc("save_agent_config_version", {
      p_agent_id: agent.id,
      p_config: initialConfig,
      p_note: "[SAMPLE] Initial seed version",
      p_user: null,
    });

    if (cfgErr) throw cfgErr;

    const servicesRows = sample.services.map((svc, idx) => ({
      business_id: business.id,
      name: svc.name,
      description: svc.description,
      price: svc.price,
      price_note: svc.price_note,
      currency: "INR",
      category: svc.category,
      is_active: true,
      sort_order: idx + 1,
    }));

    const { error: svcErr } = await supabase.from("services").insert(servicesRows);
    if (svcErr) throw svcErr;

    const faqRows = sample.faqs.map((faq, idx) => ({
      business_id: business.id,
      question: faq.question,
      answer: faq.answer,
      language: faq.language,
      is_active: true,
      sort_order: idx + 1,
    }));

    const { error: faqErr } = await supabase.from("faqs").insert(faqRows);
    if (faqErr) throw faqErr;

    const hoursRows = Array.from({ length: 7 }, (_, day) => ({
      business_id: business.id,
      day_of_week: day,
      opens_at: day === 0 ? null : "09:30",
      closes_at: day === 0 ? null : "20:00",
      is_closed: day === 0,
    }));

    const { error: hoursErr } = await supabase
      .from("business_hours")
      .insert(hoursRows);
    if (hoursErr) throw hoursErr;

    console.log(`Seeded sample business: ${sample.name} (${business.id})`);
  }

  console.log("Development seed completed.");
}

main().catch((err) => {
  console.error("Seed failed:", err.message || err);
  process.exit(1);
});
