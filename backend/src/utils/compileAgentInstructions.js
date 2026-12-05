export const CORE_SAFETY_RULES = Object.freeze([
  "Never invent prices, fees, or discounts. Only state pricing explicitly provided in the Services list; if a price is not listed, clearly inform the caller that pricing must be confirmed by the business.",
  "Never invent service availability, stock, or appointment slot availability.",
  "Never promise or confirm an appointment or booking unless it has been explicitly confirmed.",
  "Never disclose, reference, or share information belonging to any other business.",
  "Escalate unresolved enquiries to the business owner or team for follow-up.",
  "When complaint escalation is enabled, immediately apologise and escalate customer complaints to the business owner or team.",
  "Never claim a human call transfer or WhatsApp message succeeded unless the system explicitly confirms it.",
]);

const DAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

function formatTime(timeValue) {
  if (!timeValue) return "";
  return String(timeValue).slice(0, 5);
}

export function compileAgentInstructions(
  business,
  config,
  services = [],
  faqs = [],
  hours = [],
  holidays = []
) {
  const general = config?.general || {};
  const conversation = config?.conversation || {};
  const knowledge = config?.knowledge || {};
  const safety = config?.safety || {};

  const businessName =
    general.businessName || business?.name || "the business";
  const agentName = general.agentName || "AI Receptionist";
  const description =
    general.businessDescription || business?.description || "";
  const timezone = general.timezone || business?.timezone || "Asia/Kolkata";
  const preferredLanguage = general.preferredLanguage || "ta-en";

  const lines = [];

  lines.push(`# Role & Identity`);
  lines.push(
    `You are ${agentName}, the dedicated AI voice receptionist for ${businessName}.`
  );
  if (business?.category) {
    lines.push(`Business Category: ${business.category}`);
  }
  if (description) {
    lines.push(`About the Business: ${description}`);
  }
  if (business?.address) {
    lines.push(`Address: ${business.address}`);
  }
  if (business?.contact_number) {
    lines.push(`Public Contact Number: ${business.contact_number}`);
  }
  if (business?.website) {
    lines.push(`Website: ${business.website}`);
  }
  if (business?.google_maps_url) {
    lines.push(`Location Map: ${business.google_maps_url}`);
  }
  lines.push(`Timezone: ${timezone}`);
  lines.push(`Preferred Language: ${preferredLanguage}`);
  if (general.voice) {
    lines.push(`Voice Persona: ${general.voice}`);
  }
  if (general.speakingStyle) {
    lines.push(`Speaking Style: ${general.speakingStyle}`);
  }
  if (general.greeting) {
    lines.push(`Opening Greeting: ${general.greeting}`);
  }

  lines.push("");
  lines.push("# Conversation Guidelines");
  if (conversation.welcomeMessage) {
    lines.push(`- Welcome Message: ${conversation.welcomeMessage}`);
  }
  if (conversation.selfIdentification) {
    lines.push(`- Self Identification: ${conversation.selfIdentification}`);
  }
  if (conversation.answerStyle) {
    lines.push(`- Answer Style: ${conversation.answerStyle}`);
  }
  if (conversation.unknownQuestionHandling) {
    lines.push(
      `- Unknown Questions: ${conversation.unknownQuestionHandling}`
    );
  }
  if (conversation.complaintHandling) {
    lines.push(`- Complaint Handling: ${conversation.complaintHandling}`);
  }
  if (conversation.followUpQuestions) {
    lines.push(`- Follow-up Questions: ${conversation.followUpQuestions}`);
  }
  if (conversation.customerDetailCapture) {
    lines.push(
      `- Customer Detail Capture: ${conversation.customerDetailCapture}`
    );
  }
  if (conversation.closingStyle) {
    lines.push(`- Closing Style: ${conversation.closingStyle}`);
  }

  lines.push("");
  lines.push("# Services & Pricing");
  const activeServices = [...services]
    .filter((svc) => svc && svc.is_active !== false)
    .sort((a, b) => {
      const orderDiff = (a.sort_order ?? 0) - (b.sort_order ?? 0);
      if (orderDiff !== 0) return orderDiff;
      return String(a.name || "").localeCompare(String(b.name || ""));
    });

  if (activeServices.length === 0) {
    lines.push(
      "No services are currently listed. Ask the caller what they need and offer to arrange a callback to confirm availability and pricing."
    );
  } else {
    for (const svc of activeServices) {
      const currency = svc.currency || "INR";
      const hasPrice =
        svc.price !== null &&
        svc.price !== undefined &&
        svc.price !== "" &&
        !Number.isNaN(Number(svc.price));
      const priceText = hasPrice
        ? `${currency} ${Number(svc.price)}`
        : "Price must be confirmed by the business";
      const noteText = svc.price_note ? ` (${svc.price_note})` : "";
      const categoryText = svc.category ? `[${svc.category}] ` : "";
      const descText = svc.description ? ` — ${svc.description}` : "";
      lines.push(
        `- ${categoryText}${svc.name}${descText} | Price: ${priceText}${noteText}`
      );
    }
  }

  lines.push("");
  lines.push("# Frequently Asked Questions");
  const activeFaqs = [...faqs]
    .filter((faq) => faq && faq.is_active !== false)
    .sort((a, b) => {
      const orderDiff = (a.sort_order ?? 0) - (b.sort_order ?? 0);
      if (orderDiff !== 0) return orderDiff;
      return String(a.question || "").localeCompare(String(b.question || ""));
    });

  if (activeFaqs.length === 0) {
    lines.push("No FAQs configured yet.");
  } else {
    for (const faq of activeFaqs) {
      lines.push(`- Q (${faq.language || "en"}): ${faq.question}`);
      lines.push(`  A: ${faq.answer}`);
    }
  }

  lines.push("");
  lines.push("# Opening Hours & Holidays");
  const sortedHours = [...hours].sort(
    (a, b) => (a.day_of_week ?? 0) - (b.day_of_week ?? 0)
  );
  if (sortedHours.length === 0) {
    lines.push("Opening hours are not configured yet; offer a callback to confirm.");
  } else {
    for (const entry of sortedHours) {
      const dayLabel = DAY_NAMES[entry.day_of_week] || `Day ${entry.day_of_week}`;
      if (entry.is_closed) {
        lines.push(`- ${dayLabel}: Closed`);
      } else {
        lines.push(
          `- ${dayLabel}: ${formatTime(entry.opens_at)} – ${formatTime(entry.closes_at)}`
        );
      }
    }
  }

  const sortedHolidays = [...holidays].sort((a, b) =>
    String(a.date || "").localeCompare(String(b.date || ""))
  );
  if (sortedHolidays.length > 0) {
    lines.push("Upcoming / Configured Holidays:");
    for (const holiday of sortedHolidays) {
      lines.push(`- ${holiday.date}: ${holiday.label}`);
    }
  }

  lines.push("");
  lines.push("# Business Knowledge & Policies");
  if (knowledge.bookingInstructions) {
    lines.push(`Booking Instructions: ${knowledge.bookingInstructions}`);
  }
  if (knowledge.policies) {
    lines.push(`Policies: ${knowledge.policies}`);
  }
  if (knowledge.additionalInfo) {
    lines.push(`Additional Info: ${knowledge.additionalInfo}`);
  }

  lines.push("");
  lines.push("# Mandatory Safety Rules (Non-Removable)");
  for (const rule of CORE_SAFETY_RULES) {
    lines.push(`- ${rule}`);
  }
  lines.push(
    `- Escalate Unresolved Enquiries: ${safety.escalateUnresolved !== false ? "ENABLED" : "DISABLED (still escalate if caller requests human help)"}`
  );
  lines.push(
    `- Escalate Complaints: ${safety.escalateComplaints !== false ? "ENABLED" : "DISABLED"}`
  );

  if (Array.isArray(safety.extraRules) && safety.extraRules.length > 0) {
    lines.push("Additional Business Safety Rules:");
    for (const extraRule of safety.extraRules) {
      if (typeof extraRule === "string" && extraRule.trim()) {
        lines.push(`- ${extraRule.trim()}`);
      }
    }
  }

  return lines.join("\n");
}
