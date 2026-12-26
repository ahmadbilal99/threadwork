import { useEffect, useState } from "react";
import { CalendarDays, CheckCircle2 } from "lucide-react";
import { SERVICES } from "../data/services.js";
import { TIME_SLOTS } from "../data/site.js";
import { API_CONFIGURED } from "../api/client.js";
import { getAvailability, submitForm } from "../api/submitForm.js";

const EMPTY = {
  name: "", email: "", phone: "", service: SERVICES[0].title, date: "", time: "", notes: "",
};

export default function Booking() {
  const [form, setForm] = useState(EMPTY);
  const [status, setStatus] = useState("idle"); // idle | sending | sent | error
  const [error, setError] = useState("");
  const [reference, setReference] = useState(null);
  const [availability, setAvailability] = useState(null); // null = unknown, else { closed, slots }

  const update = (field) => (e) => setForm({ ...form, [field]: e.target.value });
  const today = new Date().toLocaleDateString("en-CA"); // local YYYY-MM-DD

  // Ask the server which times are still free whenever the chosen date changes.
  useEffect(() => {
    setAvailability(null);
    setForm((f) => (f.time ? { ...f, time: "" } : f));
    if (!form.date || !API_CONFIGURED) return;

    let ignore = false; // if the date changes again before this reply arrives, drop the stale reply
    getAvailability(form.date)
      .then((data) => { if (!ignore) setAvailability(data); })
      .catch(() => { /* keep the generic list; the server re-checks on submit anyway */ });
    return () => { ignore = true; };
  }, [form.date]);

  const submit = async (e) => {
    e.preventDefault();
    setStatus("sending");
    try {
      const result = await submitForm("booking", form);
      setReference(result.id ?? null);
      setStatus("sent");
    } catch (err) {
      setError(err.message);
      setStatus("error");
      if (err.code === "SLOT_FULL") {
        // someone else took it first: refresh the list and clear the choice
        setForm((f) => ({ ...f, time: "" }));
        getAvailability(form.date).then(setAvailability).catch(() => {});
      }
    }
  };

  if (status === "sent") {
    return (
      <section className="section page-top">
        <div className="booking-confirm" role="status">
          <CheckCircle2 size={34} />
          <h1>Request received</h1>
          <p>
            We've pencilled in a {form.service.toLowerCase()} visit for {form.name} on {form.date}{" "}
            ({form.time}). {reference && <>Your reference is <strong>#{reference}</strong>. </>}
            We'll call or email to confirm within one business day.
          </p>
          <button
            className="btn btn-ghost"
            onClick={() => { setForm(EMPTY); setReference(null); setStatus("idle"); }}
          >
            Book another visit
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="section page-top">
      <p className="kicker">Booking</p>
      <h1>Book a visit</h1>
      <p className="section-lead">
        Tell us a little about what you need. This holds your spot — we'll confirm details by phone.
      </p>

      <form className="booking-form" onSubmit={submit}>
        <div className="form-grid">
          <label>
            Full name
            <input required value={form.name} onChange={update("name")} />
          </label>
          <label>
            Email
            <input required type="email" value={form.email} onChange={update("email")} />
          </label>
          <label>
            Phone
            <input required type="tel" value={form.phone} onChange={update("phone")} />
          </label>
          <label>
            Service
            <select value={form.service} onChange={update("service")}>
              {SERVICES.map((s) => <option key={s.title}>{s.title}</option>)}
            </select>
          </label>
          <label>
            Preferred date
            <input required type="date" min={today} value={form.date} onChange={update("date")} />
          </label>
          <label>
            Preferred time
            <select required value={form.time} onChange={update("time")}>
              <option value="">{form.date ? "Select a time" : "Choose a date first"}</option>
              {availability
                ? availability.slots.map((s) => (
                    <option key={s.time} value={s.time} disabled={s.remaining === 0}>
                      {s.time}{s.remaining === 0 ? " (unavailable)" : ""}
                    </option>
                  ))
                : TIME_SLOTS.map((t) => <option key={t}>{t}</option>)}
            </select>
          </label>
        </div>
        {availability?.closed && (
          <p className="form-error" role="status">We are closed on Sundays. Please choose another date.</p>
        )}
        <label className="full-width">
          Anything we should know about scheduling or access?
          <textarea
            rows={4}
            value={form.notes}
            onChange={update("notes")}
            placeholder="Accessibility needs, preferred therapist, best time to call..."
          />
        </label>
        <p className="form-note">
          Please don't include detailed medical information here. Your therapist will ask about
          that at your first visit.
        </p>
        {status === "error" && <p className="form-error" role="alert">{error}</p>}
        <button className="btn btn-primary" type="submit" disabled={status === "sending"}>
          <CalendarDays size={18} /> {status === "sending" ? "Sending..." : "Request booking"}
        </button>
      </form>
    </section>
  );
}
