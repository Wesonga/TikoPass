import { useEffect, useRef, useState } from "react";
import { MessageCircle, Send, Sparkles, X } from "lucide-react";

const suggestedQuestions = [
  "Where are my tickets?",
  "How do I post an event?",
  "How do free tickets work?",
  "How do I find an event?",
  "What if my M-Pesa prompt doesn't arrive?",
  "How do I use my ticket at the gate?",
  "Can I cancel my ticket?",
  "Can I edit ticket prices?",
  "How do I get an organizer account?",
];

function getAnswer(question) {
  const text = question.toLowerCase();

  if (text.includes("free") || text.includes("register")) {
    return "Choose a ticket tier marked Free and select Get free ticket. Sign in first; your ticket will be added to My Tickets when registration succeeds.";
  }
  if (
    text.includes("find") ||
    text.includes("search") ||
    text.includes("browse") ||
    text.includes("discover")
  ) {
    return "Open the Events page and use the search box to look up an event by name, venue, or location.";
  }
  if (
    text.includes("gate") ||
    text.includes("scan") ||
    text.includes("check in") ||
    text.includes("check-in")
  ) {
    return "Open My Tickets and show the ticket’s QR code to gate staff. They can scan it to validate your entry.";
  }
  if (text.includes("tier") || text.includes("price")) {
    return "Ticket tiers and prices are set by the event organizer. The organizer dashboard currently lets organizers edit event details, but not ticket tiers. Contact the organizer if a tier needs changing.";
  }
  if (text.includes("cancel") && text.includes("ticket")) {
    return "TikoPass does not currently offer self-service ticket cancellation or refunds. Contact the event organizer to ask about their ticket policy.";
  }
  if (text.includes("cancel") && (text.includes("event") || text.includes("organizer"))) {
    return "Organizers can cancel an event from My events if there are no sold tickets or pending payments. If tickets have already been sold, contact an admin to discuss next steps.";
  }
  if (
    text.includes("prompt") ||
    text.includes("not received") ||
    text.includes("didn't arrive") ||
    text.includes("did not arrive")
  ) {
    return "Check that the phone number is correct and able to receive M-Pesa prompts. Check My Tickets before trying again; if you may have been charged, don't start another payment until its status is checked.";
  }
  if (
    text.includes("event") &&
    (text.includes("post") || text.includes("organizer") || text.includes("create"))
  ) {
    return "Organizers can sign in and choose Post event. Your account needs the ORGANIZER role, which an admin assigns. Add event details and at least one ticket tier before publishing.";
  }
  if (
    text.includes("payment") ||
    text.includes("mpesa") ||
    text.includes("m-pesa") ||
    text.includes("pay")
  ) {
    return "For paid tickets, enter your M-Pesa number and approve the prompt on your phone. Once payment is confirmed, your ticket will appear under My Tickets. If you were charged but see no ticket, avoid paying again until the payment status is checked.";
  }
  if (text.includes("ticket") || text.includes("qr")) {
    return "After you sign in, open My Tickets to see your issued tickets and QR codes. Paid tickets appear after payment is confirmed; free tickets appear as soon as registration is complete.";
  }
  if (text.includes("login") || text.includes("sign in") || text.includes("account")) {
    return "Use the Sign in link in the top navigation. Organizer accounts must be created or assigned the ORGANIZER role by a TikoPass admin.";
  }

  return "I can help you find events, use tickets, register for free, make payments, and manage events. Try one of the suggested questions, or rephrase what you need.";
}

export default function SupportChatWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState([
    {
      id: 1,
      sender: "assistant",
      text: "Hi! I can help with common TikoPass questions. What would you like to know?",
    },
  ]);
  const messageEndRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      messageEndRef.current?.scrollIntoView({ behavior: "smooth" });
      inputRef.current?.focus();
    }
  }, [isOpen, messages]);

  function sendMessage(question) {
    const text = question.trim();
    if (!text) return;

    setMessages((current) => [
      ...current,
      { id: Date.now(), sender: "user", text },
      { id: Date.now() + 1, sender: "assistant", text: getAnswer(text) },
    ]);
    setInput("");
  }

  function handleSubmit(event) {
    event.preventDefault();
    sendMessage(input);
  }

  return (
    <div className="fixed bottom-4 right-4 z-50 sm:bottom-6 sm:right-6">
      {isOpen && (
        <section
          role="dialog"
          aria-label="TikoPass support chat"
          className="mb-3 flex h-[min(34rem,calc(100dvh-7rem))] w-[min(24rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-slate-900/20"
        >
          <header className="flex items-center justify-between bg-gradient-to-r from-rose-800 to-rose-700 px-4 py-4 text-white">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15">
                <Sparkles size={19} aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-bold">TikoPass help</h2>
                <p className="text-xs text-rose-100">Quick answers, anytime</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Close support chat"
              className="rounded-full p-2 text-white/90 transition-colors hover:bg-white/15 hover:text-white"
            >
              <X size={20} aria-hidden="true" />
            </button>
          </header>

          <div
            className="flex-1 space-y-3 overflow-y-auto bg-slate-50 p-4"
            aria-live="polite"
          >
            {messages.map((message) => (
              <div
                key={message.id}
                className={`flex ${message.sender === "user" ? "justify-end" : "justify-start"}`}
              >
                <p
                  className={`max-w-[88%] whitespace-pre-line rounded-2xl px-3.5 py-2.5 text-sm leading-6 ${
                    message.sender === "user"
                      ? "rounded-br-md bg-rose-700 text-white"
                      : "rounded-bl-md border border-slate-200 bg-white text-slate-700 shadow-sm"
                  }`}
                >
                  {message.text}
                </p>
              </div>
            ))}
            <div ref={messageEndRef} />
          </div>

          <div className="space-y-3 border-t border-slate-100 bg-white p-3">
            <div className="flex max-h-28 flex-wrap gap-2 overflow-y-auto">
              {suggestedQuestions.map((question) => (
                <button
                  key={question}
                  type="button"
                  onClick={() => sendMessage(question)}
                  className="rounded-full border border-rose-200 bg-rose-50 px-3 py-1.5 text-left text-xs font-medium text-rose-800 transition-colors hover:border-rose-300 hover:bg-rose-100"
                >
                  {question}
                </button>
              ))}
            </div>
            <form onSubmit={handleSubmit} className="flex items-center gap-2">
              <label className="sr-only" htmlFor="support-chat-input">
                Ask a question
              </label>
              <input
                ref={inputRef}
                id="support-chat-input"
                value={input}
                onChange={(event) => setInput(event.target.value)}
                placeholder="Type your question..."
                className="min-w-0 flex-1 rounded-full border border-slate-300 px-4 py-2.5 text-sm text-slate-900 outline-none transition focus:border-rose-500 focus:ring-2 focus:ring-rose-100"
              />
              <button
                type="submit"
                disabled={!input.trim()}
                aria-label="Send message"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-rose-700 text-white transition-colors hover:bg-rose-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Send size={17} aria-hidden="true" />
              </button>
            </form>
            <p className="text-center text-[11px] text-slate-400">
              Automated help · Don’t share passwords or payment details
            </p>
          </div>
        </section>
      )}

      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-label={isOpen ? "Close support chat" : "Open support chat"}
        aria-expanded={isOpen}
        className="ml-auto flex h-14 w-14 items-center justify-center rounded-full bg-rose-700 text-white shadow-lg shadow-rose-900/25 transition hover:-translate-y-0.5 hover:bg-rose-800 focus-visible:outline-offset-4"
      >
        {isOpen ? (
          <X size={23} aria-hidden="true" />
        ) : (
          <MessageCircle size={23} aria-hidden="true" />
        )}
      </button>
    </div>
  );
}
