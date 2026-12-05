import type { PriorityLevel, TriageCard } from "@/agents/types";

export type OperatorVerificationStatus = "pending" | "confirmed" | "rejected";

export type QueueFilter =
  | "All"
  | PriorityLevel
  | "Needs Verification";

export interface ControlRoomCard extends TriageCard {
  operator_status: OperatorVerificationStatus;
  approved_suggestions: string[];
  operator_edited?: boolean;
}

export interface EditCardPayload {
  location: string | null;
  people_count: number | null;
  priority: PriorityLevel;
  injuries: string | null;
}
