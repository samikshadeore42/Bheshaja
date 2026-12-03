import Link from "next/link";

const STEPS = [
  { href: "/doctor", n: "1", title: "Doctor issues", text: "Dr Meera issues a signed prescription credential to Arjun. The PDF is encrypted before it is stored." },
  { href: "/patient", n: "2", title: "Patient shares less", text: "Arjun sees the pharmacy over-asking and hides his diagnosis and phone (selective disclosure)." },
  { href: "/pharmacy", n: "3", title: "Pharmacy verifies", text: "Nine checks, a drug clash check on the cart, then dispensing revokes the credential." },
  { href: "/regulator", n: "4", title: "Regulator watches", text: "A reuse attempt at Pharmacy B is blocked and shows up here, with no patient data." },
];

export default function Home() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-3xl font-extrabold">One prescription. One dispense. Only what is needed.</h1>
      <p className="mt-2 max-w-2xl text-slate-600">
        RxShield issues e-prescriptions as verifiable credentials on Sethu, lets the patient reveal only what a pharmacy needs,
        checks the cart for dangerous clashes, and revokes the prescription once it is dispensed.
      </p>
      <div className="mt-8 grid gap-4 md:grid-cols-4">
        {STEPS.map((s) => (
          <Link key={s.href} href={s.href} className="card block hover:border-teal-600">
            <div className="text-3xl font-black text-teal-700">{s.n}</div>
            <div className="mt-1 font-bold">{s.title}</div>
            <p className="mt-1 text-sm text-slate-600">{s.text}</p>
          </Link>
        ))}
      </div>
    </main>
  );
}
