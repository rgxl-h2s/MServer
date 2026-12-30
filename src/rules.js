export const RULE_EVENTS = [
  "Player joins", "Player leaves", "Player dies", "Player falls", "Player breaks a block",
  "Player places a block", "Player enters a region", "Player sends a message", "Server starts", "Timer expires",
];

export const RULE_ACTIONS = [
  "Send message", "Broadcast message", "Give item", "Remove item", "Teleport player",
  "Change game mode", "Give money", "Execute permitted server command", "Set variable",
  "Reset player blocks", "Apply effects",
];

export function validateRule(rule) {
  const errors = [];
  if (typeof rule?.name !== "string" || !rule.name.trim()) errors.push("Enter a rule name.");
  if (!RULE_EVENTS.includes(rule?.condition)) errors.push("Choose a supported event.");
  if (!RULE_ACTIONS.includes(rule?.action)) errors.push("Choose a supported action.");
  if (typeof rule?.profileId !== "string" || !rule.profileId.trim()) errors.push("Choose a saved profile.");
  if (["Player enters a region", "Timer expires"].includes(rule?.condition) && !rule.conditionDetails?.trim()) {
    errors.push("Add the region name or timer duration for this event.");
  }
  if (rule?.action && rule.action !== "Reset player blocks" && !rule.details?.trim()) {
    errors.push("Add the details this action needs.");
  }
  return errors;
}

export function createRule(input, id = crypto.randomUUID(), createdAt = new Date().toISOString()) {
  const rule = {
    id,
    name: String(input.name ?? "").trim(),
    condition: input.condition,
    conditionDetails: String(input.conditionDetails ?? "").trim(),
    action: input.action,
    details: String(input.details ?? "").trim(),
    profileId: input.profileId,
    createdAt,
  };
  const errors = validateRule(rule);
  if (errors.length) throw new TypeError(errors.join(" "));
  return rule;
}
