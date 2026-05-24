import type { DineoutIntake, DineoutCandidate } from "@/types/agent";

export function createDineoutSession(
  location: string,
  date: string,
  time: string
): DineoutIntake {
  return { step: "guests", location, date, time };
}

export function advanceDineoutStep(
  intake: DineoutIntake,
  answers: Partial<DineoutIntake>
): DineoutIntake {
  const updated = { ...intake, ...answers };
  const stepOrder: DineoutIntake["step"][] = [
    "guests",
    "food_pref",
    "vibe",
    "occasion",
    "budget",
    "selecting",
    "done",
  ];
  const currentIndex = stepOrder.indexOf(updated.step);
  if (currentIndex < stepOrder.length - 1) {
    updated.step = stepOrder[currentIndex + 1];
  }
  return updated;
}

export function isDineoutComplete(intake: DineoutIntake): boolean {
  return (
    intake.guests !== undefined &&
    intake.foodPref !== undefined &&
    intake.vibe !== undefined &&
    intake.occasion !== undefined &&
    (intake.budgetMax !== undefined || intake.budgetMin !== undefined)
  );
}

export function formatCandidatesForDisplay(
  candidates: DineoutCandidate[],
  date: string,
  area: string
): string {
  const lines = [
    `Found ${candidates.length} option${candidates.length !== 1 ? "s" : ""} for ${date} evening in ${area}:\n`,
  ];

  candidates.forEach((c, i) => {
    const deal = c.deal ? `\n   Deal: ${c.deal}` : "";
    lines.push(
      `**${i + 1}. ${c.name}** ⭐ ${c.rating}\n` +
        `   Slot: ${c.availableSlot} | ₹${c.costForTwo.toLocaleString("en-IN")} for two\n` +
        `   ${c.vibes.slice(0, 3).join(", ")}\n` +
        `   ${c.description}${deal}\n`
    );
  });

  lines.push("Reply **1**, **2**, or **3** to book.");
  return lines.join("\n");
}
