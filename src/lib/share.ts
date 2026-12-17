// Text and link for inviting classmates over WhatsApp.
import { joinLink } from "@/data/classes";

export function shareMessage(className: string, joinCode: string, origin: string): string {
  return `Join "${className}" on Aaj Kya Hai? to see our lecture timetable, with cancellations and holidays:\n${joinLink(origin, joinCode)}\nJoin code: ${joinCode}`;
}

/** Opens WhatsApp (app on phones, web on computers) with the message ready to send. */
export function whatsappLink(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}
